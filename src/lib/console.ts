// Console motif renderer. Reads events mirrored by the head bootstrap and
// prints the last 6 to the hero panel. Suffix reflects live consent: "pushed"
// once analytics consent is granted, otherwise "queued: consent pending".
// Reduced motion disables the typing effect and just appends lines.

const MAX_LINES = 6;
const SPEC_EVENTS = new Set([
  "consent_update",
  "cta_click",
  "scroll_depth",
  "form_start",
  "form_submit",
  "outbound_click",
]);

type Token = { text: string; cls: string };

const reduceMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function stamp(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function paramString(item: Record<string, unknown>): string {
  const entries = Object.entries(item).filter(([k]) => k !== "event");
  if (!entries.length) return "";
  const body = entries.map(([k, v]) => `${k}: ${String(v)}`).join(", ");
  return `{ ${body} }`;
}

function tokensFor(item: Record<string, unknown>): Token[] {
  const granted = window.__fbConsent === "granted";
  const params = paramString(item);
  const tokens: Token[] = [
    { text: `${stamp()} `, cls: "console-time" },
    { text: String(item.event), cls: "console-event" },
  ];
  if (params) tokens.push({ text: ` ${params}`, cls: "console-params" });
  tokens.push({
    text: granted ? "  -> pushed" : "  -> queued: consent pending",
    cls: granted ? "console-suffix-pushed" : "console-suffix-queued",
  });
  return tokens;
}

function sliceHtml(tokens: Token[], count: number): string {
  let remaining = count;
  let html = "";
  for (const t of tokens) {
    if (remaining <= 0) break;
    const part = t.text.slice(0, remaining);
    html += `<span class="${t.cls}">${esc(part)}</span>`;
    remaining -= part.length;
  }
  return html;
}

function fullHtml(tokens: Token[]): string {
  return tokens.map((t) => `<span class="${t.cls}">${esc(t.text)}</span>`).join("");
}

function typeInto(li: HTMLElement, tokens: Token[]): void {
  const total = tokens.reduce((n, t) => n + t.text.length, 0);
  let shown = 0;
  const step = () => {
    shown = Math.min(total, shown + 2);
    li.innerHTML = sliceHtml(tokens, shown);
    if (shown < total) window.setTimeout(step, 16);
  };
  step();
}

export function initConsole(): void {
  const list = document.getElementById("console-lines");
  const badge = document.getElementById("console-state");
  if (!list) return;

  const setBadge = () => {
    if (badge) badge.textContent = `consent: ${window.__fbConsent || "denied"}`;
  };

  const append = (item: Record<string, unknown>, animate: boolean) => {
    const li = document.createElement("li");
    const tokens = tokensFor(item);
    if (animate && !reduceMotion()) {
      typeInto(li, tokens);
    } else {
      li.innerHTML = fullHtml(tokens);
    }
    list.appendChild(li);
    while (list.children.length > MAX_LINES) list.removeChild(list.firstChild!);
    setBadge();
  };

  // Opening line: the current consent state on load.
  setBadge();
  append(
    { event: "consent_default", analytics_storage: window.__fbConsent || "denied" },
    false,
  );

  // Replay any events that fired before this script mounted.
  const buffer = (window as unknown as { __fbEvents?: Record<string, unknown>[] })
    .__fbEvents;
  if (Array.isArray(buffer)) {
    for (const item of buffer.slice(-MAX_LINES)) {
      if (SPEC_EVENTS.has(String(item.event))) append(item, false);
    }
  }

  window.addEventListener("fb:event", (e) => {
    const detail = (e as CustomEvent<Record<string, unknown>>).detail;
    if (detail && SPEC_EVENTS.has(String(detail.event))) append(detail, true);
  });
}
