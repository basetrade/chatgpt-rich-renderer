export type StyleMode = "original" | "adaptive";
export type ExportMode = "rich" | "markdown" | "snapshot";
export interface ClipWarning {
  code: string;
  message: string;
}
export interface Asset {
  labels?: string[];
  path: string;
  data: string;
}
export interface ImageAudit {
  total: number;
  saved: number;
  recovered: number;
  missing: {
    label: string;
    attempts: number;
    reason: string;
    online?: boolean;
  }[];
}
export interface ClipResult {
  imageAudit?: ImageAudit;
  markdown: string;
  snapshot: string;
  warnings: ClipWarning[];
  assets: Asset[];
}
export const LIMITS = {
  sourceBytes: 8_000_000,
  resourceBytes: 3_000_000,
  totalResourceBytes: 12_000_000,
  height: 30000,
  nodes: 15000,
};
export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
export function fence(s: string, lang: string): string {
  const n = Math.max(3, ...[...s.matchAll(/`+/g)].map((m) => m[0].length + 1));
  const f = "`".repeat(n);
  return `${f}${lang}\n${s.trim()}\n${f}`;
}
export function safeName(s: string): string {
  return (
    s
      // eslint-disable-next-line no-control-regex
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
      .replace(/^\.+/, "")
      .trim()
      .slice(0, 100) || "ChatGPT clip"
  );
}
export function safeFolder(s: string): string {
  const parts = s.replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.some((p) => p === "." || p === ".." || p.startsWith(".")))
    throw new Error("目录必须是 Vault 内的普通相对目录");
  return parts.map(safeName).join("/");
}
export function redactSecrets(s: string): string {
  return s
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{12,}/gi, "Bearer [REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, "[REDACTED KEY]")
    .replace(
      /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
      "[REDACTED JWT]",
    )
    .replace(
      /((?:access[_-]?token|session[_-]?token|api[_-]?key|authorization|password|cookie)\s*[=:]\s*["']?)[^\s"'<>&]+/gi,
      "$1[REDACTED]",
    );
}
export function cleanUrl(raw: string, base?: string): string {
  try {
    const u = new URL(raw, base);
    if (!["http:", "https:"].includes(u.protocol)) return "";
    u.username = "";
    u.password = "";
    for (const k of [...u.searchParams.keys()])
      if (/token|key|auth|session|sig|credential|code/i.test(k))
        u.searchParams.delete(k);
    u.hash = "";
    return u.href;
  } catch {
    return "";
  }
}
export function validHeightMessage(
  data: unknown,
  id: string,
  token: string,
): data is { height: number } {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return (
    d.type === "rich-height-v1" &&
    d.id === id &&
    d.token === token &&
    typeof d.height === "number" &&
    Number.isFinite(d.height) &&
    d.height >= 24 &&
    d.height <= LIMITS.height
  );
}

export const SNAPSHOT_BREAK = "\n<!--rich-clip-message-->\n";
