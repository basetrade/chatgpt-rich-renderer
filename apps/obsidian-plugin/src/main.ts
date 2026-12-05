import {
  Plugin,
  MarkdownRenderChild,
  PluginSettingTab,
  Setting,
  type App,
} from "obsidian";
import {
  mountRichFrame,
  type FrameHandle,
} from "../../../packages/core/src/renderer";
import { resolveAssets } from "./assets";
import type { StyleMode } from "../../../packages/shared/src/protocol";
interface Settings {
  scripts: boolean;
  mode: StyleMode;
  trustedHashes: string[];
}
async function hash(source: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(source.trim()),
  );
  return [...new Uint8Array(bytes)]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
class RichChild extends MarkdownRenderChild {
  private frame?: FrameHandle;
  constructor(
    el: HTMLElement,
    private source: string,
    private settings: Settings,
  ) {
    super(el);
  }
  onload() {
    this.containerEl.classList.add("rich-renderer-block");
    try {
      this.frame = mountRichFrame(this.containerEl, this.source, this.settings);
    } catch (e) {
      const p = this.containerEl.createEl("p", { cls: "rich-renderer-error" });
      p.textContent = String(e);
    }
  }
  onunload() {
    this.frame?.dispose();
  }
}
export default class RichRenderer extends Plugin {
  settings: Settings = { scripts: false, mode: "original", trustedHashes: [] };
  async onload() {
    const data = await this.loadData();
    this.settings = {
      scripts: data?.scripts === true,
      mode: data?.mode === "adaptive" ? "adaptive" : "original",
      trustedHashes: Array.isArray(data?.trustedHashes)
        ? data.trustedHashes.filter(
            (x: unknown) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x),
          )
        : [],
    };
    this.registerMarkdownCodeBlockProcessor(
      "rich-html",
      async (source, el, ctx) => {
        const resolved = await resolveAssets(this.app, source, ctx.sourcePath);
        ctx.addChild(
          new RichChild(el, resolved, {
            ...this.settings,
            scripts:
              this.settings.scripts ||
              this.settings.trustedHashes.includes(await hash(source)),
          }),
        );
      },
    );
    this.addSettingTab(new RichSettings(this.app, this));
    this.addCommand({
      id: "trust-active-note",
      name: "Trust rich blocks in current note",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return;
        const text = await this.app.vault.read(file);
        const matches = [
          ...text.matchAll(/^(`{3,})rich-html\s*\n([\s\S]*?)^\1\s*$/gm),
        ];
        for (const m of matches) {
          const digest = await hash(m[2]);
          if (!this.settings.trustedHashes.includes(digest))
            this.settings.trustedHashes.push(digest);
        }
        await this.saveData(this.settings);
      },
    });
  }
}
class RichSettings extends PluginSettingTab {
  constructor(
    app: App,
    private owner: RichRenderer,
  ) {
    super(app, owner);
  }
  display() {
    this.containerEl.empty();
    this.containerEl.createEl("h2", { text: "Rich Renderer" });
    new Setting(this.containerEl)
      .setName("执行可信笔记中的 JavaScript")
      .setDesc(
        "默认关闭。开启后应用于此 Vault 的所有 rich-html 块；仅对已审查的笔记开启。沙箱隔离宿主，但不是恶意脚本的完整网络或资源消耗防护。更改后重新打开笔记。",
      )
      .addToggle((t) =>
        t.setValue(this.owner.settings.scripts).onChange(async (v) => {
          this.owner.settings.scripts = v;
          await this.owner.saveData(this.owner.settings);
        }),
      );
    new Setting(this.containerEl)
      .setName("样式模式")
      .setDesc(
        "Adaptive 跟随主题；Original 保留捕获时的颜色。更改后重新打开笔记。",
      )
      .addDropdown((d) =>
        d
          .addOption("adaptive", "Adaptive")
          .addOption("original", "Original")
          .setValue(this.owner.settings.mode)
          .onChange(async (v) => {
            this.owner.settings.mode = v as StyleMode;
            await this.owner.saveData(this.owner.settings);
          }),
      );
  }
}
