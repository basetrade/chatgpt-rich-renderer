import { TFile, type App } from "obsidian";
/** Resolve only explicit relative assets/ images through the mobile-safe Vault API. */
export async function resolveAssets(
  app: App,
  source: string,
  sourcePath: string,
): Promise<string> {
  const refs = [
    ...new Set(
      source.match(/assets\/[a-f0-9]{24}\.(?:png|jpeg|gif|webp|avif)/g) || [],
    ),
  ];
  for (const ref of refs) {
    const file = app.vault.getAbstractFileByPath(
      sourcePath.slice(0, sourcePath.lastIndexOf("/") + 1) + ref,
    );
    if (!(file instanceof TFile) || file.stat.size > 3_000_000) continue;
    const data = new Uint8Array(await app.vault.readBinary(file));
    let binary = "";
    for (let i = 0; i < data.length; i += 8192)
      binary += String.fromCharCode(...data.subarray(i, i + 8192));
    source = source
      .split(ref)
      .join(`data:image/${file.extension};base64,${btoa(binary)}`);
  }
  return source;
}
