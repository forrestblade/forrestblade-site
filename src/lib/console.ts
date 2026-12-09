// dataLayer.stream — the measurement ledger.
//
// Not a fake terminal: a structured ledger of the visitor's OWN events.
// Newest row drops onto the top of the stack (house gravity), each row
// shows session-relative time, the event, its params as key=value pairs,
// and a live status chip:
//
//   HELD  — recorded in this browser's dataLayer, sent nowhere
//   SENT  — processed by GTM (only possible after consent)
//   LOCAL — informational, never leaves the page (the consent default)
//
// The consent moment is the centrepiece: when the visitor accepts, every
// HELD chip flips to SENT one after another — because that is literally
// what GTM does with the queued dataLayer when it loads.
//
// Reduced motion: rows appear instantly, chips flip without animation.

// The ledger is scrollable: keep the whole session (within reason) so the
// visitor can scroll back through everything they fired.
const MAX_ROWS = 40;
const SPEC_EVENTS = new Set([
  "consent_update",
  "cta_click",
  "section_view",
  "scroll_depth",
  "form_start",
  "form_submit",
  "outbound_click",
]);

type State = "held" | "sent" | "local";

const reduceMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Session clock: when this visit started. The layout's head script stamps
 *  it on the first page of the visit, so it is kept across pages. */
function sessionStart(): number {
  const KEY = "fb_visit_start";
  const now = Date.now();
  try {
    const saved = Number(sessionStorage.getItem(KEY));
    if (saved && !Number.isNaN(saved)) return saved;
    sessionStorage.setItem(KEY, String(now));
  } catch {
    /* storage blocked: per-page clock is fine */
  }
  return now;
}

function rel(ts: number, start: number): string {
  const s = Math.max(0, (ts - start) / 1000);
  return `+${s < 100 ? s.toFixed(1) : String(Math.round(s))}s`;
}

export function initConsole(): void {
  const list = document.getElementById("console-lines");
  const badge = document.getElementById("console-state");
  const tally = document.getElementById("console-tally");
  if (!list) return;

  const start = sessionStart();
  const counts: Record<State, number> = { held: 0, sent: 0, local: 0 };

  const consent = () =>
    window.__fbConsent === "granted" ? "granted" : "denied";

  const setBadge = () => {
    if (badge) badge.textContent = `consent: ${consent()}`;
  };

  const setTally = () => {
    if (tally) {
      tally.textContent = `${counts.held + counts.sent} events · ${
        counts.held
      } held · ${counts.sent} sent`;
    }
  };

  const paramsHtml = (item: Record<string, unknown>): string =>
    Object.entries(item)
      .filter(
        ([k]) => k !== "event" && !k.startsWith("__") && !k.startsWith("gtm"),
      )
      .map(
        ([k, v]) =>
          `<span class="console-kv"><b>${esc(k)}</b>=${esc(String(v))}</span>`,
      )
      .join(" ");

  const makeRow = (
    item: Record<string, unknown>,
    state: State,
    animate: boolean,
  ): HTMLElement => {
    const li = document.createElement("li");
    li.className = "console-row";
    li.dataset.state = state;
    if (animate && !reduceMotion()) li.classList.add("console-row--drop");
    const ts = typeof item.__ts === "number" ? (item.__ts as number) : Date.now();
    li.innerHTML =
      `<span class="console-t">${rel(ts, start)}</span>` +
      `<span class="console-event">${esc(String(item.event))}</span>` +
      `<span class="console-params">${paramsHtml(item)}</span>` +
      `<span class="console-status">${state}</span>`;
    return li;
  };

  const append = (item: Record<string, unknown>, animate: boolean) => {
    const state: State =
      item.event === "consent_default"
        ? "local"
        : consent() === "granted"
          ? "sent"
          : "held";
    counts[state]++;
    list.prepend(makeRow(item, state, animate));
    while (list.children.length > MAX_ROWS) {
      list.removeChild(list.lastChild!);
    }
    setBadge();
    setTally();
  };

  // The consent moment, made visible: every held row flips to sent, one
  // after another. (GTM processes the whole queued dataLayer on load, so
  // the flip is a fact, not theatre.)
  const flushHeld = () => {
    const rows = Array.from(
      list.querySelectorAll<HTMLElement>('[data-state="held"]'),
    );
    const rm = reduceMotion();
    rows.forEach((row, i) => {
      const go = () => {
        row.dataset.state = "sent";
        const chip = row.querySelector(".console-status");
        if (chip) chip.textContent = "sent";
        if (!rm) {
          row.classList.remove("console-row--flip");
          void (row as HTMLElement).offsetWidth; // restart the animation
          row.classList.add("console-row--flip");
        }
      };
      // Stagger the flips, but cap the total so a long session's backlog
      // doesn't take five seconds to flush.
      if (rm) go();
      else window.setTimeout(go, 140 + Math.min(i * 110, 1400));
    });
    counts.sent += counts.held;
    counts.held = 0;
    setTally();
  };

  // Initial render: the consent default (timestamped at session start —
  // it has applied since before anything else ran) plus every buffered
  // event from this session, sorted by time so the column reads strictly
  // newest-first from top to bottom.
  setBadge();
  const initial: Record<string, unknown>[] = [
    { event: "consent_default", analytics_storage: consent(), __ts: start },
  ];
  const buffer = window.__fbEvents;
  if (Array.isArray(buffer)) {
    for (const item of buffer.slice(-MAX_ROWS)) {
      if (SPEC_EVENTS.has(String(item.event))) initial.push(item);
    }
  }
  initial
    .sort(
      (a, b) =>
        (typeof a.__ts === "number" ? (a.__ts as number) : 0) -
        (typeof b.__ts === "number" ? (b.__ts as number) : 0),
    )
    .forEach((item) => append(item, false));

  window.addEventListener("fb:event", (e) => {
    const detail = (e as CustomEvent<Record<string, unknown>>).detail;
    if (!detail || !SPEC_EVENTS.has(String(detail.event))) return;
    const isGrant =
      detail.event === "consent_update" &&
      detail.consent_state === "granted";
    append(detail, true);
    if (isGrant) flushHeld();
  });
}
