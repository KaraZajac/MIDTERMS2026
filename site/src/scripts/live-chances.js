// /results/: each chamber's chance of Democratic control through election
// night, as a small step chart (Kara's ask on Nov 4, through MIDTERMS2026),
// inside the closed "How the chances moved on election night" under the gauges
// (live-gauges.js, whose summary is its title). live.json's
// history is [[t, house, senate, governor, called], ...], oldest first: the
// forecast of record at the deadline, then a point whenever a chance or the
// number of calls changed. Each value holds until the next point. The axis
// starts at 6 p.m. ET with the value in force then and runs to now while the
// chances move; once they have settled it ends soon after the last move (axis()).
// One series per chart (no legend: the caption names it), a dashed 50% line,
// a crosshair with the site's tooltip on hover, and every step as a table.
import { say } from "./say.js";
import { pct1, percent, sayNodes } from "./words.js";
import { h, CHAMBER, now, clock, closeClock, day, dayClock, et } from "./live-util.js";

const HOUR = 3600000;
const X0 = Date.parse("2026-11-03T23:00:00Z"); // 6 p.m. ET, when the first polls closed
const QUIET = 12 * HOUR; // no move for this long: the chances have settled
const KEYS = [
  ["house", CHAMBER.house, 1],
  ["senate", CHAMBER.senate, 2],
  ["governor", CHAMBER.governor, 3],
];
const W = 1000; // viewBox units across; 100 down
const SVG = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};
const ok = (p) => Array.isArray(p) && Number.isFinite(Date.parse(p[0])) && [1, 2, 3].every((i) => p[i] == null || (typeof p[i] === "number" && p[i] >= 0 && p[i] <= 1));

export function chancesBlock() {
  return h(
    "section",
    { class: "hero-chances", "data-chances": true, hidden: true },
    h(
      "div",
      { class: "chn-grid" },
      KEYS.map(([k, name]) =>
        h(
          "figure",
          { class: "chn", "data-chn": k },
          h("figcaption", {}, h("span", { class: "chn-name" }, name), h("span", { class: "chn-now", "data-chn-now": true })),
          h("div", { class: "chn-plot", "data-chn-plot": true }),
        ),
      ),
    ),
    h(
      "p",
      { class: "live-small" },
      say("Democrats' chance of control through the night, given the races called by then, from the frozen forecast at 6 p.m. ET. Each step is a batch of calls; the dashed line is 50%."),
      h("span", { "data-chn-end": true }),
    ),
    h("details", { class: "chn-table" }, h("summary", {}, say("Every step, as a table")), h("div", { class: "chn-table-wrap", "data-chn-table": true })),
  );
}

let last = null;
// Until the chances settle the last step runs to now, so redraw each minute even
// when no new file comes.
setInterval(() => {
  if (last && !last.settled && document.visibilityState === "visible") paintChances(last.box, last.data);
}, 60000);

/** Where the axis ends, and when a chance last moved as readers see it (">99.9%"
 *  to ">99.9%" is no move). Races were called until Dec 4, but nothing moved
 *  after 11:05 p.m. on election night: an axis running on to today squeezed that
 *  night into a sliver and smeared 190 hour labels together. */
function axis(H, data) {
  let moved = X0;
  for (const [, , i] of KEYS) {
    let shown = null;
    for (const p of H) {
      if (typeof p[i] !== "number") continue;
      if (shown != null && pct1(p[i]) !== shown) moved = Math.max(moved, Date.parse(p[0]));
      shown = pct1(p[i]);
    }
  }
  const settled = data.status === "complete" || now() - moved > QUIET;
  // Settled: the first whole hour at least half an hour on, so the level it settled at shows.
  const tEnd = settled ? Math.ceil((moved + HOUR / 2) / HOUR) * HOUR : Math.max(now(), Date.parse(H[H.length - 1][0]) + 60000, X0 + HOUR);
  return { tEnd, moved, settled };
}

export function paintChances(box, data) {
  const H = (Array.isArray(data?.history) ? data.history : []).filter(ok).sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
  box.hidden = H.length === 0;
  if (!H.length) return;
  const { tEnd, moved, settled } = axis(H, data);
  last = { box, data, settled };
  for (const [key, name, i] of KEYS) {
    const fig = box.querySelector(`[data-chn="${key}"]`);
    const steps = stepsFor(H, i, tEnd);
    fig.hidden = !steps.length;
    if (steps.length) draw(fig, name, steps, tEnd, settled);
  }
  const ends = { time: clock(moved), day: day(moved), end: closeClock(tEnd) };
  box.querySelector("[data-chn-end]").replaceChildren(
    settled && moved > X0 ? ` ${say("The chances last moved at {time} ET on {day}, so the charts end at {end}; calls since then haven't moved them.", ends)}` : "",
  );
  table(box.querySelector("[data-chn-table]"), H);
}

/** [{from, to, v, called, t}] from 6 p.m. ET to tEnd; the value in force at 6 p.m. starts it. */
function stepsFor(H, i, tEnd) {
  const out = [];
  for (let k = 0; k < H.length; k++) {
    const v = H[k][i];
    if (typeof v !== "number") continue;
    const t = Date.parse(H[k][0]);
    const next = H.slice(k + 1).find((p) => typeof p[i] === "number");
    const to = Math.min(next ? Date.parse(next[0]) : tEnd, tEnd);
    if (to <= X0) continue;
    if (t >= tEnd) break; // after the axis: the table still lists it
    // One step per point, even when the chance didn't move, so each tooltip's
    // time and call count belong together.
    out.push({ from: Math.max(t, X0), to, v, called: H[k][4], t });
  }
  return out;
}

function when(t) {
  return t < X0 ? say("Before results (the forecast)") : et(clock(new Date(t).toISOString()));
}

function draw(fig, name, steps, tEnd, settled) {
  const x = (t) => ((t - X0) / (tEnd - X0)) * W;
  const y = (v) => 100 * (1 - v);
  const plot = fig.querySelector("[data-chn-plot]");
  const svg = s("svg", { viewBox: `0 0 ${W} 100`, preserveAspectRatio: "none", "aria-hidden": "true" });
  svg.append(s("line", { class: "chn-rule", x1: 0, x2: W, y1: 100, y2: 100 }));
  svg.append(s("line", { class: "chn-half", x1: 0, x2: W, y1: 50, y2: 50 }));
  let d = `M${x(steps[0].from).toFixed(1)} ${y(steps[0].v).toFixed(2)}`;
  for (const [k, st] of steps.entries()) {
    if (k) d += `V${y(st.v).toFixed(2)}`;
    d += `H${x(st.to).toFixed(1)}`;
  }
  svg.append(s("path", { class: "chn-line", d }));
  // A hit area per step, the full height: the site's tooltip reads it.
  for (const st of steps) {
    const r = s("rect", { class: "chn-hit", x: x(st.from).toFixed(1), y: 0, width: Math.max(0.5, x(st.to) - x(st.from)).toFixed(1), height: 100 });
    r.dataset.tipValue = [when(st.t), say("Democrats {chance}", { chance: pct1(st.v) }), say("{n} called##races, by that time", { n: st.called ?? 0 })].join(" · ");
    r.dataset.tipLabel = name;
    svg.append(r);
  }
  const cross = h("div", { class: "chn-cross" });
  const dot = h("div", { class: "chn-dot" });
  const labels = [
    [percent("100%"), 0],
    [percent("50%"), 50],
    [percent("0%"), 100],
  ].map(([t, top]) => h("span", { class: "chn-y", style: `top:${top}%` }, t));
  const ticks = hourTicks(tEnd, settled).map((t) => h("span", { class: t === X0 ? "chn-x is-first" : t === tEnd ? "chn-x is-last" : "chn-x", style: `left:${(x(t) / W) * 100}%` }, closeClock(new Date(t).toISOString())));
  plot.replaceChildren(svg, ...labels, ...ticks, cross, dot);
  const lastStep = steps[steps.length - 1];
  fig.querySelector("[data-chn-now]").replaceChildren(...sayNodes((v) => say("Democrats {chance}", v), { chance: h("strong", {}, pct1(lastStep.v)) }).filter(Boolean));
  plot.setAttribute("role", "img");
  plot.setAttribute("aria-label", say("{chamber}: Democrats' chance of control, {start} at 6 p.m. ET, {last} now.", { chamber: name, start: pct1(steps[0].v), last: pct1(lastStep.v) }));
  plot.onpointermove = (e) => {
    const b = plot.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const t = X0 + f * (tEnd - X0);
    const st = steps.find((q) => t >= q.from && t < q.to) ?? lastStep;
    cross.style.left = `${f * 100}%`;
    dot.style.left = `${f * 100}%`;
    dot.style.top = `${y(st.v)}%`;
    plot.classList.add("is-hover");
  };
  plot.onpointerleave = () => plot.classList.remove("is-hover");
}

/** Whole hours (ET is a whole number of hours off UTC) from 6 p.m., spaced to fit;
 *  a settled axis ends on a whole hour, so its end is labelled too. */
function hourTicks(tEnd, settled) {
  const hours = (tEnd - X0) / HOUR;
  const every = hours <= 5 ? 1 : hours <= 10 ? 2 : hours <= 18 ? 3 : 6;
  const out = [];
  for (let t = X0; t <= tEnd - 0.4 * every * HOUR; t += every * HOUR) out.push(t);
  if (settled) out.push(tEnd);
  return out;
}

function table(wrap, H) {
  const rows = H.slice(-200).reverse();
  wrap.replaceChildren(
    h(
      "table",
      {},
      h("thead", {}, h("tr", {}, [say("Time (ET)"), CHAMBER.house, CHAMBER.senate, CHAMBER.governor, say("Called##table heading: how many races had been called by then")].map((t) => h("th", { scope: "col" }, t)))),
      h(
        "tbody",
        {},
        rows.map((p) =>
          h(
            "tr",
            {},
            h("td", {}, Date.parse(p[0]) < X0 ? say("Forecast of record##the forecast that counts, frozen before the polls opened") : dayClock(p[0])),
            [1, 2, 3].map((i) => h("td", {}, typeof p[i] === "number" ? pct1(p[i]) : "—")),
            h("td", {}, String(p[4] ?? "")),
          ),
        ),
      ),
    ),
    H.length > 200 ? h("p", { class: "live-small" }, say("The latest 200 of {n} steps.", { n: H.length })) : "",
  );
}
