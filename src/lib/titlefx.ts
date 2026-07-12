/**
 * titlefx — letter physics for display titles.
 *
 * Each [data-titlefx] element gets its text split into letter spans and an
 * entrance simulation in the house physics language. Every title on the
 * site runs a DIFFERENT simulation:
 *
 *   drop  — letters fall, bounce, and shove their neighbours (footer)
 *   rise  — launched from below the line, apex, land back down (audit)
 *   swing — letters hinge from their tops like shop signs (about)
 *   stamp — letters slam down from z-space in random order (services, 404)
 *   skid  — letters slide in sideways and brake with a lean (proof)
 *
 * After the entrance, titles stay tactile: on fine pointers the letters are
 * repelled by the cursor and spring back — with overshoot, tension released
 * — when it leaves. [data-title-repel] containers (the hero) opt into the
 * interaction only.
 *
 * Honest fallbacks: without JS titles render as plain text (the hiding rule
 * only matches once .fx-armed exists), and under reduced motion nothing
 * here runs at all.
 */

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

interface L {
  el: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rv: number;
  s: number; // scale (stamp)
  sv: number; // scale speed / spare channel
  s0: number; // initial scale (stamp)
  squash: number;
  sqv: number; // squash velocity — squish is a spring, not a snap
  restTilt: number;
  g: number;
  rest: number;
  bounces: number;
  start: number;
  live: boolean;
  done: boolean;
  flag: boolean; // sim-specific (e.g. "has crossed the line" for rise)
}

const mkL = (el: HTMLElement): L => ({
  el,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  rot: 0,
  rv: 0,
  s: 1,
  sv: 0,
  s0: 1,
  squash: 0,
  sqv: 0,
  restTilt: rnd(-0.9, 0.9),
  // Slower gravity + livelier restitution: hang time on the fall, a
  // rebound tall enough to read.
  g: rnd(1150, 1650),
  rest: rnd(0.34, 0.54),
  bounces: 0,
  start: 0,
  live: false,
  done: false,
  flag: false,
});

/** Split the element's text nodes into letter spans, preserving any nested
 *  markup (accent spans etc). Letters are inline-block boxes and browsers
 *  will line-break BETWEEN adjacent inline-blocks even mid-word, so every
 *  word is wrapped in an atomic .chw (nowrap) wrapper: lines can only
 *  break at the real spaces, exactly like plain text. */
function splitChars(root: HTMLElement): HTMLElement[] {
  const letters: HTMLElement[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const text = node.textContent || "";
      if (!text.trim()) return;
      const frag = document.createDocumentFragment();
      let word: HTMLElement | null = null;
      for (const ch of text) {
        if (ch === " " || ch === "\n" || ch === "\t" || ch === "\u00a0") {
          word = null;
          frag.appendChild(document.createTextNode(" "));
        } else {
          if (!word) {
            word = document.createElement("span");
            word.className = "chw";
            frag.appendChild(word);
          }
          const s = document.createElement("span");
          s.className = "ch";
          s.textContent = ch;
          letters.push(s);
          word.appendChild(s);
        }
      }
      (node as ChildNode).replaceWith(frag);
    } else if (node.nodeType === 1) {
      Array.from(node.childNodes).forEach(walk);
    }
  };
  Array.from(root.childNodes).forEach(walk);
  return letters;
}

function harness(step: (t: number, dt: number) => boolean, done: () => void) {
  let t0: number | null = null;
  let last = 0;
  const loop = (now: number) => {
    if (t0 === null) {
      t0 = now;
      last = now;
    }
    const t = now - t0;
    const dt = Math.min((now - last) / 1000, 0.032);
    last = now;
    if (step(t, dt) && t < 8000) requestAnimationFrame(loop);
    else done();
  };
  requestAnimationFrame(loop);
}

const finalize = (b: L) => {
  b.done = true;
  b.el.style.opacity = "1";
  b.el.dataset.tilt = b.restTilt.toFixed(2);
  // Demote the compositor layer the moment the letter settles.
  b.el.style.willChange = "auto";
  b.el.style.transform =
    Math.abs(b.restTilt) > 0.05
      ? `rotate(${b.restTilt.toFixed(2)}deg)`
      : "none";
};

const wake = (b: L, t: number): boolean => {
  if (b.live) return true;
  if (t < b.start) return false;
  b.live = true;
  b.el.style.opacity = "1";
  return true;
};

/* ------------------------------------------------------------- sims --- */

interface Sim {
  arm(): void;
  step(t: number, dt: number): boolean;
}

type SimFactory = (ls: L[]) => Sim;

/** Shared ground-impact handling with neighbour collisions. */
function land(b: L, i: number, ls: L[]) {
  const impact = Math.abs(b.vy);
  // One or two honest bounces above a real threshold — letters must never
  // vibrate against the floor.
  if (impact > 150 && b.bounces < 2) {
    b.vy = -impact * b.rest;
    b.bounces++;
    // Impact feeds the squash SPRING: compress over a few frames, recoil
    // past neutral into a stretch, relax. Follow-through, not a pop.
    b.sqv += Math.min(6, impact / 260);
    b.rv += rnd(-80, 80) * (impact / 1200);
    if (impact > 700) {
      [ls[i - 1], ls[i + 1]].forEach((n) => {
        if (!n || !n.live || n.y < -2 || n.bounces > 2) return;
        n.done = false;
        n.bounces++;
        n.vy = -rnd(25, 55) * (impact / 1200);
        n.rv += rnd(-60, 60) * (impact / 1200);
        n.sqv += impact / 1500;
      });
    }
  } else {
    b.vy = 0;
    // Soft final touch still thuds a little — but only a REAL arrival.
    // Resting contact re-accrues g·dt of velocity every frame (≤53), so
    // anything below that is noise; injecting it would pump the squash
    // spring forever and the letter would never settle.
    if (impact > 60) b.sqv += impact / 420;
  }
}

/** Underdamped squash spring: compress → overshoot into stretch → settle. */
function squashStep(b: L, dt: number) {
  b.sqv += (-b.squash * 180 - b.sqv * 13) * dt;
  b.squash += b.sqv * dt;
  b.squash = clamp(b.squash, -0.25, 0.45);
}

function writeBody(b: L) {
  // Airborne stretch blends WITH the squash spring: no discontinuity at
  // takeoff or touchdown.
  let st = 0;
  if (b.y < -0.5) st = Math.min(0.24, Math.abs(b.vy) / 2200);
  const sx = 1 + b.squash - st * 0.7;
  const sy = 1 - b.squash + st;
  b.el.style.transform = `translate(${b.x.toFixed(2)}%, ${b.y.toFixed(
    2,
  )}%) rotate(${b.rot.toFixed(2)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
}

const settleRot = (b: L, dt: number, k = 85, c = 9) => {
  b.rv += (b.restTilt - b.rot) * k * dt - b.rv * c * dt;
  b.rot += b.rv * dt;
};

const simDrop: SimFactory = (ls) => ({
  arm() {
    ls.forEach((b, i) => {
      b.y = -rnd(112, 158);
      b.rot = rnd(-6, 6);
      b.start = i * rnd(24, 40) + rnd(0, 90);
      b.el.style.opacity = "0";
    });
  },
  step(t, dt) {
    let busy = false;
    ls.forEach((b, i) => {
      if (b.done) return;
      if (!wake(b, t)) {
        busy = true;
        return;
      }
      b.vy += b.g * dt;
      b.y += b.vy * dt;
      if (b.y >= 0) {
        b.y = 0;
        land(b, i, ls);
      }
      squashStep(b, dt);
      settleRot(b, dt);
      writeBody(b);
      b.done =
        b.y === 0 &&
        b.vy === 0 &&
        Math.abs(b.squash) < 0.004 &&
        Math.abs(b.sqv) < 0.06 &&
        Math.abs(b.rot - b.restTilt) < 0.06 &&
        Math.abs(b.rv) < 0.8;
      if (b.done) finalize(b);
      else busy = true;
    });
    return busy;
  },
});

const simRise: SimFactory = (ls) => ({
  arm() {
    ls.forEach((b, i) => {
      b.y = rnd(112, 150); // below the line, inside the mask
      b.rot = rnd(-4, 4);
      b.start = i * rnd(18, 30) + rnd(0, 70);
      b.el.style.opacity = "1"; // clipped by the mask until it climbs
    });
  },
  step(t, dt) {
    let busy = false;
    ls.forEach((b, i) => {
      if (b.done) return;
      if (!b.live) {
        if (t < b.start) {
          busy = true;
          return;
        }
        b.live = true;
        // Launch: enough speed to overshoot the baseline by a small apex.
        const apex = rnd(6, 22);
        b.vy = -Math.sqrt(2 * b.g * (b.y + apex));
      }
      b.vy += b.g * dt;
      b.y += b.vy * dt;
      if (b.y < 0) b.flag = true; // has cleared the line going up
      if (b.flag && b.y >= 0) {
        b.y = 0;
        land(b, i, ls);
      }
      squashStep(b, dt);
      settleRot(b, dt);
      writeBody(b);
      b.done =
        b.flag &&
        b.y === 0 &&
        b.vy === 0 &&
        Math.abs(b.squash) < 0.004 &&
        Math.abs(b.sqv) < 0.06 &&
        Math.abs(b.rot - b.restTilt) < 0.06 &&
        Math.abs(b.rv) < 0.8;
      if (b.done) finalize(b);
      else busy = true;
    });
    return busy;
  },
});

const simSwing: SimFactory = (ls) => ({
  arm() {
    ls.forEach((b, i) => {
      b.el.style.transformOrigin = "50% 0%"; // hinged at the top
      b.rot = (i % 2 ? -1 : 1) * rnd(45, 85);
      b.start = i * rnd(20, 34) + rnd(0, 60);
      b.el.style.opacity = "0";
    });
  },
  step(t, dt) {
    let busy = false;
    ls.forEach((b) => {
      if (b.done) return;
      if (!wake(b, t)) {
        busy = true;
        return;
      }
      // Damped pendulum: stiffness and damping differ per letter.
      b.rv += (b.restTilt - b.rot) * (b.g / 14) * dt - b.rv * rnd(3.1, 3.7) * dt;
      b.rot += b.rv * dt;
      b.el.style.transform = `rotate(${b.rot.toFixed(2)}deg)`;
      b.done = Math.abs(b.rot - b.restTilt) < 0.08 && Math.abs(b.rv) < 1;
      if (b.done) finalize(b);
      else busy = true;
    });
    return busy;
  },
});

const simStamp: SimFactory = (ls) => ({
  arm() {
    ls.forEach((b) => {
      b.s0 = rnd(1.5, 1.95);
      b.s = b.s0;
      b.sv = rnd(3.2, 5.2); // closing speed
      b.start = rnd(0, 480); // random order: not a typewriter
      b.el.style.transformOrigin = "50% 60%";
      b.el.style.opacity = "0";
    });
  },
  step(t, dt) {
    let busy = false;
    ls.forEach((b, i) => {
      if (b.done) return;
      if (!b.live) {
        if (t < b.start) {
          busy = true;
          return;
        }
        b.live = true;
      }
      if (b.s > 1) {
        b.s -= b.sv * dt;
        if (b.s <= 1) {
          // The stamp hits the page.
          b.s = 1;
          b.sqv += rnd(3, 4.5);
          b.rv += rnd(-260, 260);
          [ls[i - 1], ls[i + 1]].forEach((n) => {
            if (!n || !n.live || n.s > 1) return;
            n.done = false;
            n.sqv += rnd(0.8, 1.6);
            n.rv += rnd(-50, 50);
          });
        }
        b.el.style.opacity = clamp(
          ((b.s0 - b.s) / (b.s0 - 1)) ** 2,
          0,
          1,
        ).toFixed(3);
      }
      squashStep(b, dt);
      settleRot(b, dt, 100, 9);
      const sx = b.s * (1 + b.squash);
      const sy = b.s * (1 - b.squash);
      b.el.style.transform = `scale(${sx.toFixed(3)},${sy.toFixed(
        3,
      )}) rotate(${b.rot.toFixed(2)}deg)`;
      b.done =
        b.s === 1 &&
        Math.abs(b.squash) < 0.004 &&
        Math.abs(b.sqv) < 0.06 &&
        Math.abs(b.rot - b.restTilt) < 0.06 &&
        Math.abs(b.rv) < 0.8;
      if (b.done) finalize(b);
      else busy = true;
    });
    return busy;
  },
});

const simSkid: SimFactory = (ls) => {
  const dir = Math.random() > 0.5 ? 1 : -1;
  return {
    arm() {
      ls.forEach((b, i) => {
        b.x = dir * rnd(70, 130);
        // Enter from the leading edge: trailing letters start later.
        const order = dir > 0 ? ls.length - 1 - i : i;
        b.start = order * rnd(14, 26) + rnd(0, 50);
        b.sv = rnd(110, 160); // spring stiffness, per letter
        b.el.style.opacity = "0";
      });
    },
    step(t, dt) {
      let busy = false;
      ls.forEach((b) => {
        if (b.done) return;
        if (!wake(b, t)) {
          busy = true;
          return;
        }
        b.vx += -b.x * b.sv * dt - b.vx * 12 * dt;
        b.x += b.vx * dt;
        const skew = clamp(-b.vx * 0.02, -12, 12);
        settleRot(b, dt, 90, 9);
        b.el.style.transform = `translateX(${b.x.toFixed(
          2,
        )}%) skewX(${skew.toFixed(2)}deg) rotate(${b.rot.toFixed(2)}deg)`;
        b.done =
          Math.abs(b.x) < 0.1 &&
          Math.abs(b.vx) < 2 &&
          Math.abs(skew) < 0.1 &&
          Math.abs(b.rot - b.restTilt) < 0.06;
        if (b.done) finalize(b);
        else busy = true;
      });
      return busy;
    },
  };
};

const SIMS: Record<string, SimFactory> = {
  drop: simDrop,
  rise: simRise,
  swing: simSwing,
  stamp: simStamp,
  skid: simSkid,
};

/* ------------------------------------------------ pointer repulsion --- */
/*
  Titles are tactile after they settle.

  Fine pointers (mouse/trackpad): letters near the cursor are pushed away
  and held against their home springs (tension); when the cursor leaves,
  the springs snap them back with an underdamped jiggle (release).

  Coarse pointers (touch): hover doesn't exist, so the interaction is an
  impulse — a tap bursts the nearby letters away from the finger and the
  same springs carry them home.
*/
function attachRepel(container: HTMLElement, letters: HTMLElement[]) {
  if (reduce || !letters.length) return;
  interface P {
    el: HTMLElement;
    cx: number;
    cy: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    base: string;
  }
  let ps: P[] = [];
  let R = 80;
  let inside = false;
  let running = false;
  let mx = 0;
  let my = 0;
  let last = 0;

  // Letters are re-queried on every prime, not frozen at attach time: the
  // hero verb cycle knocks old letters out and drops NEW spans in, and the
  // newcomers must be tactile too. Letters still in flight ([data-fly])
  // belong to their entrance sim — two writers on one transform is a
  // flicker — so they join on the first prime after they settle.
  const prime = () => {
    ps = Array.from(container.querySelectorAll<HTMLElement>(".ch"))
      .filter((el) => el.isConnected && !el.dataset.fly)
      .map((el) => {
        const r = el.getBoundingClientRect();
        el.style.willChange = "transform";
        // "none" is not composable ("none translate(…)" is invalid and the
        // whole transform gets dropped) — treat it as empty.
        const cur = el.style.transform;
        return {
          el,
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          base: !cur || cur === "none" ? "" : cur,
        };
      });
    if (ps.length) {
      R = Math.max(70, ps[0].el.getBoundingClientRect().height * 1.4);
    }
  };

  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.032);
    last = now;
    let energy = 0;
    for (const p of ps) {
      if (inside) {
        const dx = p.cx + p.x - mx;
        const dy = p.cy + p.y - my;
        const d = Math.hypot(dx, dy) || 1;
        if (d < R) {
          const f = ((R - d) / R) * 3600;
          p.vx += (dx / d) * f * dt;
          p.vy += (dy / d) * f * dt;
        }
      }
      // Home spring, deliberately underdamped: the snap-back overshoots.
      p.vx += -p.x * 170 * dt - p.vx * 8 * dt;
      p.vy += -p.y * 170 * dt - p.vy * 8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.el.style.transform =
        p.base + ` translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      energy += Math.abs(p.x) + Math.abs(p.vx) + Math.abs(p.y) + Math.abs(p.vy);
    }
    if (inside || energy > ps.length * 0.6) {
      requestAnimationFrame(loop);
    } else {
      for (const p of ps) {
        p.el.style.transform = p.base;
        p.el.style.willChange = "auto";
      }
      running = false;
    }
  };

  const startLoop = () => {
    if (!running && ps.length) {
      running = true;
      last = performance.now();
      requestAnimationFrame(loop);
    }
  };

  if (fine) {
    const activate = (e: PointerEvent) => {
      if (container.hasAttribute("data-fx-busy")) return;
      mx = e.clientX;
      my = e.clientY;
      if (!inside) {
        prime();
        inside = true;
      }
      startLoop();
    };
    container.addEventListener("pointerenter", activate);
    container.addEventListener("pointermove", activate, { passive: true });
    container.addEventListener("pointerleave", () => {
      inside = false;
    });
  } else {
    container.addEventListener(
      "pointerdown",
      (e: PointerEvent) => {
        if (container.hasAttribute("data-fx-busy")) return;
        // Keep existing motion if letters are still returning from the
        // last tap; only re-measure from rest.
        if (!running) prime();
        const R2 = R * 1.4;
        for (const p of ps) {
          const dx = p.cx + p.x - e.clientX;
          const dy = p.cy + p.y - e.clientY;
          const d = Math.hypot(dx, dy) || 1;
          if (d < R2) {
            const f = ((R2 - d) / R2) * rnd(520, 760);
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        startLoop();
      },
      { passive: true },
    );
  }
  // Scrolling shifts the cached letter centers; treat it as a leave and
  // let the tension release.
  window.addEventListener(
    "scroll",
    () => {
      inside = false;
    },
    { passive: true },
  );
  // A word swap finished settling (hero verb cycle). Drop any live repel
  // offsets, then re-measure: mid-hover the fresh letters become tactile
  // immediately instead of waiting for the pointer to leave and return.
  container.addEventListener("fx:settled", () => {
    for (const p of ps) p.el.style.transform = p.base;
    if (inside) {
      prime();
      startLoop();
    } else {
      ps = [];
    }
  });
}

/* --------------------------------------------------------- bootstrap --- */

/** Screen readers get the plain sentence once; the animated letters are
 *  decoration. The element's content moves into an aria-hidden wrapper
 *  (which is what gets split) and an sr-only twin carries the text — so
 *  the heading keeps a real accessible name and assistive tech never
 *  meets the letter spans. Returns the wrapper to split. */
function shieldLetters(el: HTMLElement): HTMLElement {
  const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
  const holder = document.createElement("span");
  holder.setAttribute("aria-hidden", "true");
  while (el.firstChild) holder.appendChild(el.firstChild);
  if (txt) {
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = txt;
    el.appendChild(sr);
  }
  el.appendChild(holder);
  return holder;
}

function animateTitle(el: HTMLElement, type: string, extraDelay: number) {
  const letters = splitChars(shieldLetters(el));
  if (!letters.length) return;
  // Layer promotion only for the duration of the flight.
  letters.forEach((l) => {
    l.style.willChange = "transform";
  });
  const ls = letters.map(mkL);
  const sim = (SIMS[type] || simDrop)(ls);
  sim.arm();
  ls.forEach((b) => {
    b.start += extraDelay;
  });
  el.classList.add("fx-armed");
  el.setAttribute("data-fx-busy", "1");
  const begin = () => {
    harness(sim.step, () => {
      ls.forEach((b) => {
        if (!b.done) finalize(b);
      });
      el.removeAttribute("data-fx-busy");
      attachRepel(el, letters);
    });
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.disconnect();
          begin();
        });
      },
      { threshold: 0.25 },
    );
    io.observe(el);
  } else {
    begin();
  }
}

export function initTitleFx() {
  if (reduce) return; // titles stay static, fully visible
  const els = Array.from(
    document.querySelectorAll<HTMLElement>("[data-titlefx]"),
  );
  // Lines that share a heading start one after another.
  const counts = new Map<Element, number>();
  els.forEach((el) => {
    const head = el.closest("h1,h2,h3,p") || el;
    const n = counts.get(head) || 0;
    counts.set(head, n + 1);
    animateTitle(el, el.getAttribute("data-titlefx") || "drop", n * 170);
  });
  // Repel-only containers (the hero headline runs its own entrance).
  document
    .querySelectorAll<HTMLElement>("[data-title-repel]")
    .forEach((el) => {
      attachRepel(el, Array.from(el.querySelectorAll<HTMLElement>(".ch")));
    });
  // Plain headings that opt into pointer physics without an entrance:
  // split in place (no visual change at rest) and wire the interaction —
  // hover repulsion on fine pointers, tap bursts on touch.
  document.querySelectorAll<HTMLElement>("[data-repel]").forEach((el) => {
    attachRepel(el, splitChars(shieldLetters(el)));
  });
}
