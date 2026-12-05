import DOMPurify from "dompurify";
import {
  LIMITS,
  validHeightMessage,
  type StyleMode,
} from "../../shared/src/protocol";
export interface RenderOptions {
  scripts?: boolean;
  mode?: StyleMode;
  title?: string;
}
export interface FrameHandle {
  iframe: HTMLIFrameElement;
  dispose(): void;
  updateTheme(): void;
}

/** No note HTML is ever attached to the host document. DOMParser documents remain inert. */
export function prepareDocument(
  source: string,
  options: RenderOptions,
  id: string,
  token: string,
): string {
  if (new TextEncoder().encode(source).length > LIMITS.sourceBytes)
    throw new Error("富文本块超过 8 MB，请拆分后再渲染。");
  const parsed = new DOMParser().parseFromString(source, "text/html");
  const scripts = options.scripts
    ? [...parsed.querySelectorAll("script:not([src])")]
        .filter(
          (s) =>
            !s.getAttribute("type") ||
            s.getAttribute("type") === "text/javascript",
        )
        .map((s) => s.textContent || "")
    : [];
  parsed
    .querySelectorAll(
      "script,base,meta,link,iframe,object,embed,form,input[type=password],template",
    )
    .forEach((e) => e.remove());
  const cleaned = DOMPurify.sanitize(parsed.documentElement.outerHTML, {
    WHOLE_DOCUMENT: true,
    ADD_TAGS: ["style"],
    ADD_ATTR: ["data-rich-captured", "data-d-component", "data-d-direction"],
    FORBID_TAGS: [
      "foreignObject",
      "animate",
      "set",
      "iframe",
      "object",
      "embed",
      "form",
      "base",
      "meta",
      "link",
    ],
    FORBID_ATTR: ["srcdoc", "formaction", "action", "ping", "target"],
    ALLOW_DATA_ATTR: false,
  });
  const doc = new DOMParser().parseFromString(cleaned, "text/html");
  doc.querySelectorAll("a").forEach((a) => a.removeAttribute("href"));
  // Inline CSS is retained, but its resource requests are constrained by CSP.
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const meta = doc.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = `default-src 'none'; script-src 'nonce-${nonce}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'`;
  doc.head.prepend(meta);
  const style = doc.createElement("style");
  style.textContent = `html,body{margin:0!important;padding:0!important;min-height:0!important;background:transparent;overflow-x:auto}body{display:flow-root;overflow-wrap:anywhere}*,*::before,*::after{box-sizing:border-box}img,svg,canvas,video{max-width:100%}img{height:auto}button,input,select{font:inherit}body{color:var(--rich-text,#252525);font-family:var(--rich-font,system-ui);line-height:1.55}html[data-rich-mode=adaptive] body{color:var(--rich-text)!important;font-family:var(--rich-font)!important}html[data-rich-mode=adaptive] body *:not(svg *){font-family:inherit!important}html[data-rich-mode=adaptive] [data-rich-captured]{color:var(--rich-text)!important;} :root{--rich-accent:#5872db;--rich-surface:#f2f4fa;--rich-border:#d9dce6}`;
  doc.head.append(style);
  doc.documentElement.dataset.richMode = options.mode || "original";
  const bridge = doc.createElement("script");
  bridge.setAttribute("nonce", nonce);
  bridge.textContent = `(()=>{const id=${JSON.stringify(id)},token=${JSON.stringify(token)};let last=0,raf=0;const send=()=>{raf=0;const h=Math.min(${LIMITS.height},Math.max(24,Math.ceil(document.body.getBoundingClientRect().height)+2));if(h!==last){last=h;parent.postMessage({type:'rich-height-v1',id,token,height:h},'*')}};const schedule=()=>{if(!raf)raf=setTimeout(send,16)};const ro=new ResizeObserver(schedule);ro.observe(document.body);const mo=new MutationObserver(schedule);mo.observe(document.body,{childList:true,subtree:true,attributes:true,characterData:true});addEventListener('resize',schedule);document.addEventListener('load',schedule,true);document.addEventListener('toggle',schedule,true);addEventListener('message',e=>{const d=e.data;if(e.source!==parent||!d||d.type!=='rich-theme-v1'||d.id!==id||d.token!==token)return;for(const k of ['text','surface','accent','border','font'])if(typeof d[k]==='string'&&d[k].length<500)document.documentElement.style.setProperty('--rich-'+k,d[k]);document.documentElement.dataset.richHostTheme=d.dark?'dark':'light';document.documentElement.style.colorScheme=d.dark?'dark':'light';schedule()});addEventListener('pagehide',()=>{ro.disconnect();mo.disconnect();clearTimeout(raf)},{once:true});document.fonts?.ready.then(schedule);schedule()})();`;
  // Bridge is before user scripts so a throwing script cannot prevent sizing.
  doc.body.prepend(bridge);
  for (const source of scripts) {
    const s = doc.createElement("script");
    s.setAttribute("nonce", nonce);
    s.textContent = source;
    doc.body.append(s);
  }
  return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
}
export function mountRichFrame(
  host: HTMLElement,
  source: string,
  options: RenderOptions = {},
): FrameHandle {
  const win = host.ownerDocument.defaultView!;
  const id = crypto.randomUUID(),
    token = crypto.randomUUID();
  const iframe = host.ownerDocument.createElement("iframe");
  iframe.className = "rich-renderer-frame";
  iframe.title = options.title || "Rich HTML component";
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.referrerPolicy = "no-referrer";
  iframe.setAttribute(
    "allow",
    "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'",
  );
  Object.assign(iframe.style, {
    display: "block",
    width: "100%",
    border: "0",
    background: "transparent",
    height: "180px",
    margin: "0",
  });
  let disposed = false;
  const updateTheme = () => {
    if (disposed) return;
    const c = win.getComputedStyle(host);
    const v = (key: string, f: string) => c.getPropertyValue(key).trim() || f;
    iframe.contentWindow?.postMessage(
      {
        type: "rich-theme-v1",
        id,
        token,
        dark:
          host.ownerDocument.body.classList.contains("theme-dark") ||
          host.ownerDocument.documentElement.dataset.theme === "dark",
        text: v("--text-normal", c.color),
        surface: v("--background-secondary", "#f2f4fa"),
        accent: v("--interactive-accent", "#5872db"),
        border: v("--background-modifier-border", "#d9dce6"),
        font: v("--font-text", c.fontFamily),
      },
      "*",
    );
  };
  const receive = (e: MessageEvent) => {
    if (
      !disposed &&
      e.source === iframe.contentWindow &&
      e.origin === "null" &&
      validHeightMessage(e.data, id, token)
    )
      iframe.style.height = `${e.data.height}px`;
  };
  win.addEventListener("message", receive);
  iframe.addEventListener("load", updateTheme);
  const observer = new MutationObserver(updateTheme);
  observer.observe(host.ownerDocument.body, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  observer.observe(host.ownerDocument.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });
  try {
    iframe.srcdoc = prepareDocument(source, options, id, token);
    host.append(iframe);
  } catch (e) {
    win.removeEventListener("message", receive);
    observer.disconnect();
    throw e;
  }
  return {
    iframe,
    updateTheme,
    dispose() {
      disposed = true;
      win.removeEventListener("message", receive);
      iframe.removeEventListener("load", updateTheme);
      observer.disconnect();
      iframe.remove();
    },
  };
}
