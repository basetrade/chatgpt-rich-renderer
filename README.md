# ChatGPT Rich Renderer

Render `rich-html` blocks in Obsidian Reading view and Live Preview. Clipped notes can combine editable Markdown with diagrams, cards and interactive examples. The renderer works independently of the browser extension that creates these notes.

## Try it

Enable **ChatGPT Rich Renderer** in Community plugins and open [the GRPO example](examples/GRPO.md) in Reading view. Its diagrams render immediately. To test a block in your own note, paste the following example.

```rich-html
<section><p><strong>Reading check</strong></p><p>This card renders inside the note.</p></section>
```

To install a release manually, put its `main.js`, `manifest.json` and `styles.css` in the vault's `.obsidian/plugins/chatgpt-rich-renderer/` folder and enable the plugin. On mobile, sync the plugin files or copy them into the mobile vault and enable it there. Desktop Obsidian and its mobile emulation have been tested. Physical Android and iOS clients have not yet been verified.

## Scripts and data

Static rendering is the default. Review any scripts before enabling interaction. The command **Trust rich blocks in current note** trusts the exact contents of those blocks across the current vault. Reopen the note to apply it. An optional global setting enables embedded scripts across the vault. Script-enabled blocks execute in sandboxed frames.

The renderer sanitizes captured HTML with DOMPurify. It resolves local image attachments through the Obsidian vault API. The plugin requires no account, payment or external service and sends no telemetry. A note that separately embeds a remote Markdown image can cause Obsidian to contact that image's host. The **Original** style preserves the capture's colors; **Adaptive** follows the vault theme.

## Build

With Node.js 22 and npm, run `npm ci` and then `npm run build`. The release files are `main.js`, `manifest.json` and `styles.css`.

MIT license. DOMPurify's license notices are included in [licenses/dompurify](licenses/dompurify).
