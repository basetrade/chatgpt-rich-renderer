import { build } from "esbuild";

await build({
  entryPoints: ["apps/obsidian-plugin/src/main.ts"],
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2020",
  external: ["obsidian"],
  outfile: "main.js",
});
