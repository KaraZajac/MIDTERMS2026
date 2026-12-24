// The top of /results/ on election night: a status line and the next poll
// closing, then a seat bar for the House and one for the Senate (a smaller one
// for governors), each with its chamber's chance of control, and the feed of
// calls beside them. It shows as soon as a live file exists, so before the
// polls close the bars are all forecast: seats not up and uncontested races
// solid, every other race striped or grey.
//
// Built once; every update after that changes text, widths and the feed in
// place, so the bars slide and nothing jumps under a reader.
import { url } from "./words.js";
import { say } from "./say.js";
import { pct1, sayNodes } from "./words.js";
import {
  h, CHAMBER, n, stamp, et, nextClosing, schedule, closeClock, closingSource, seatBuckets, majorityLine, changedLine, medianLine, beforeResults,
  democratsHad, contested, tally, sources, allCalled,
} from "./live-util.js";
import { seatBlock, paintSeats } from "./live-seats.js";
import { feedBlock, paintFeed } from "./live-feed.js";
import { checkBlock, paintCheck } from "./live-check.js";

const CHAMBERS = [
  ["house", false],
  ["senate", false],
  ["governor", true],
];

function chamberBlock(key, compact) {
  return h(
    "article",
    { class: `hero-ch${compact ? " is-compact" : ""}`, "data-anchor": `hero:${key}`, "data-hero-ch": key },
    h("header", { class: "hero-ch-head" }, h("h3", {}, h("a", { href: url(`/${key}/`) }, CHAMBER[key])), h("p", { class: "hero-odds", "data-odds": true })),
    seatBlock(key, { compact }),
    h("div", { class: "hero-ch-lines", "data-lines": true }),
  );
}

function frame() {
  return h(
    "div",
    { class: "hero" },
    h("h2", { class: "sr-only" }, say("The results")),
    h(
      "div",
      { class: "hero-top" },
      h("p", { class: "live-fixture", "data-fixture": true, hidden: true }, say("Simulated night: test data, not real results")),
      h("p", { class: "hero-status", "data-status": true }),
      h("p", { class: "live-delay", role: "status", "data-live-delay": true, hidden: true }),
      h("div", { "data-live-next": true }),
      h("details", { class: "live-sched", "data-sched": true, hidden: true }, h("summary", {}, say("When the polls close, state by state")), h("ol", {}), h("p", { class: "live-small" })),
    ),
    h(
      "div",
      { class: "hero-grid" },
      h(
        "div",
        { class: "hero-bars" },
        CHAMBERS.map(([k, c]) => chamberBlock(k, c)),
        h(
          "p",
          { class: "live-small hero-key" },
          h("span", { class: "sb-sw dw", "aria-hidden": "true" }),
          h("span", { class: "sb-sw rw", "aria-hidden": "true" }),
          " ",
          say("Solid: won, uncontested, or not up this year."),
          " ",
          // for races still to be called: gone once there are none
          h(
            "span",
            { "data-key-open": true },
            h("span", { class: "sb-sw d3", "aria-hidden": "true" }),
            h("span", { class: "sb-sw r1", "aria-hidden": "true" }),
            " ",
            say("Striped: not called yet, shaded by how strongly the forecast favors a side given the calls so far (solid 95%+, likely 75%+, lean 60%+)."),
            " ",
            h("span", { class: "sb-sw tu", "aria-hidden": "true" }),
            " ",
            say("Grey: toss-up (neither side at 60%) or headed to a runoff."),
            " ",
          ),
          say("Past the middle line is a majority. Click a segment to list its races."),
        ),
      ),
      h("div", { class: "hero-feedwrap" }, feedBlock()),
    ),
    checkBlock(),
    h("p", { class: "live-small live-credit", "data-credit": true }),
  );
}

/** For replaceChildren(), which takes neither lists nor blanks. */
const pieces = (kids) => kids.flat(Infinity).filter((x) => x != null && x !== "");

function status(data) {
  const when = stamp(data.generated);
  const first = schedule(data)[0]?.t;
  if (data.status === "awaiting") {
    return [
      h("strong", {}, say("No races called yet.")),
      " ",
      first ? [say("Polls close from {time} ET.", { time: closeClock(first) }), " "] : "",
      say("Until then the bars show the forecast."),
      " ",
      sayNodes((v) => say("This page updates itself every 30 seconds; last update {when}.", v), { when }),
    ];
  }
  if (allCalled(data)) return [h("strong", {}, say("All {n} contested races called.", { n: contested(data.counts ?? {}) })), " ", sayNodes((v) => say("Final update {when}.", v), { when })];
  return tally(data, (called) => h("strong", {}, called));
}

function odds(key, c) {
  const L = c.live ?? {}, P = c.pre ?? {};
  const pc = L.p_control ?? {}, pp = P.p_control ?? {};
  if (L.reliable === false) {
    return [h("span", { class: "hero-odds-k" }, say("Chance of control")), h("span", {}, say("Not steady yet: too few simulations fit the calls."), " ", democratsHad(pp))];
  }
  const neither = n(pc.unclear) >= 0.0005, governor = key === "governor";
  const bold = (p) => ({ chance: h("strong", {}, pct1(p)) });
  return [
    h("span", { class: "hero-odds-k" }, governor ? say("Chance of a majority") : say("Chance of control")),
    h("span", { class: "hero-odds-v" }, h("span", { class: "key d", "aria-hidden": "true" }), sayNodes((v) => say("Dem. {chance}", v), bold(pc.D))),
    h("span", { class: "hero-odds-v" }, h("span", { class: "key r", "aria-hidden": "true" }), sayNodes((v) => say("Rep. {chance}", v), bold(pc.R))),
    neither
      ? h(
          "span",
          { class: "hero-odds-v", "data-tip-value": pct1(pc.unclear), "data-tip-label": governor ? say("A 25–25 split") : say("Neither party: an uncommitted independent decides") },
          governor ? sayNodes((v) => say("Tie {chance}##the chance that each party has 25 governors", v), bold(pc.unclear)) : sayNodes((v) => say("Neither {chance}##the chance that neither party has a majority", v), bold(pc.unclear)),
        )
      : null,
  ];
}

function lines(key, c, data) {
  const L = c.live ?? {}, P = c.pre ?? {};
  const out = [];
  const moved = n(L.p_control?.D) !== n(P.p_control?.D);
  if (data.status === "awaiting") {
    out.push(h("p", { class: "live-small" }, say("No races called yet: the stripes and the chances are the forecast.")));
  } else if (moved && P.p_control) {
    out.push(h("p", { class: "live-small" }, allCalled(data) ? say("Chances with every race called.") : say("Chances given the races called so far."), " ", beforeResults(P.p_control)));
  }
  if (L.seats && L.reliable !== false) {
    const before = data.status === "awaiting";
    out.push(h("p", { class: "live-seats" }, medianLine((v) => (before ? say("Democrats' median in the forecast: {seats}", v) : say("Democrats' median given the calls: {seats}", v)), key, L.seats)));
  }
  out.push(majorityLine(key, c), changedLine(key, c));
  return out.filter(Boolean);
}

/** Fill or update the top of /results/. */
export function renderHero(box, data, N) {
  let root = box.querySelector(":scope > .hero");
  if (!root) {
    root = frame();
    box.replaceChildren(root);
  }
  box.hidden = false;

  root.querySelector("[data-fixture]").hidden = !data.fixture;
  root.querySelector("[data-key-open]").hidden = allCalled(data);
  root.querySelector("[data-status]").replaceChildren(...pieces(status(data)));
  root.querySelector("[data-live-next]").replaceChildren(data.status === "complete" ? "" : (nextClosing(data) ?? ""));

  const sch = schedule(data);
  const det = root.querySelector("[data-sched]");
  det.hidden = !sch.length || data.status === "complete" || !nextClosing(data);
  det.querySelector("ol").replaceChildren(...sch.map((s) => h("li", {}, h("strong", {}, et(closeClock(s.t))), h("span", {}, s.text))));
  det.querySelector("p").textContent = closingSource(data.polls_close?.source);

  for (const [key] of CHAMBERS) {
    const art = root.querySelector(`[data-hero-ch="${key}"]`);
    const c = data.chambers?.[key];
    if (!c) {
      art.hidden = true;
      continue;
    }
    art.hidden = false;
    art.querySelector("[data-odds]").replaceChildren(...odds(key, c).filter(Boolean));
    paintSeats(art.querySelector(".sb"), seatBuckets(key, data, N), data, N);
    art.querySelector("[data-lines]").replaceChildren(...lines(key, c, data));
  }

  const grid = root.querySelector(".hero-grid");
  grid.classList.toggle("is-awaiting", data.status === "awaiting");
  paintFeed(root.querySelector(".feed"), data, N);
  paintCheck(root.querySelector("[data-check]"), data, N);

  root.querySelector("[data-credit]").replaceChildren(...pieces(sources(data)));
}

