// The seat bars: one per chamber, across all its seats. Democrats fill from
// the left and Republicans from the right, so whoever passes the line in the
// middle has a majority. Seats won or held are solid. Races not yet called sit
// between them, striped and tinted by how strongly the forecast, given the
// calls so far, favors a side (Solid, Likely, Lean: format.js bucket(), the
// forecast maps' thresholds); toss-ups and runoffs are grey; independents and
// others are amber, in the middle, because the model counts them as
// uncommitted. No "projected total" is added up from the stripes: the only
// projection shown is the model's own median (live.seats).
//
// A bar is built once (seatBlock) and then updated in place (paintSeats), so
// a new call slides the segments instead of redrawing them. Clicking a
// segment, or its legend entry, narrows the results board to those races.
import { say } from "./say.js";
import { h, n, int, sum, fmtInt, SEGS, raceName, segLabel, short, caucusing } from "./live-util.js";

/** "32 seats", "1 governorship" */
const seats = (key, x) => (key === "governor" ? say(x === 1 ? "{n} governorship" : "{n} governorships", { n: int(x) }) : say(x === 1 ? "{n} seat" : "{n} seats", { n: int(x) }));
// Legend words: the side is told by where the entry sits and by its group label.
const WON = say("won##seats, after their number in a legend: 260 won");
const SOLID = say("solid##seats leaning strongly one way, after their number in a legend: 12 solid, 8 likely, 5 lean");
const LIKELY = say("likely##seats that will likely go one way, after their number in a legend: 12 solid, 8 likely, 5 lean");
const LEAN = say("lean##seats leaning slightly one way, after their number in a legend: 12 solid, 8 likely, 5 lean");
const TOSS = say("toss-up##seats either side could win, after their number in a legend: 14 toss-up");
const TOSS_RUNOFF = say("toss-up or runoff##seats, after their number in a legend: 14 toss-up or runoff");
const WORD = {
  dw: WON, d3: SOLID, d2: LIKELY, d1: LEAN, tu: TOSS, r1: LEAN, r2: LIKELY, r3: SOLID, rw: WON,
  ow: say("others won##seats won by neither party, after their number in a legend: 1 others won"),
  o: say("others favored##seats an independent is favored to win, after their number in a legend: 2 others favored"),
};
const majority = (c) => say("{n} for a majority##seats: 218 for a majority", { n: int(c.majority) });
const MAJ = { house: majority, senate: () => say("50 + Vance for Republicans · 51 for Democrats"), governor: majority };

function legendItem(s) {
  return h(
    "li",
    { "data-lgi": s },
    h(
      "button",
      { type: "button", class: "sb-lg-item", "data-seg-pick": s },
      h("span", { class: `sb-sw ${s}`, "aria-hidden": "true" }),
      h("span", { class: "sb-lg-n", "data-lgn": s }, "0"),
      h("span", { class: "sb-lg-t", "data-lgt": s }, WORD[s]),
    ),
  );
}

/** The frame of one chamber's bar; paintSeats() fills it. */
export function seatBlock(key, { compact = false } = {}) {
  const dem = say("Democrats"), rep = say("Republicans"), held = say("won or held##seats a party has won, or holds with no election this year");
  return h(
    "div",
    { class: `sb${compact ? " sb-compact" : ""}`, "data-sb": key },
    h(
      "div",
      { class: "sb-ends" },
      h("div", { class: "sb-end" }, h("span", { class: "sb-party" }, h("span", { class: "key d", "aria-hidden": "true" }), dem), h("strong", { class: "sb-num", "data-end": "dw" }, "0"), h("span", { class: "sb-cap" }, held)),
      h("div", { class: "sb-end r" }, h("span", { class: "sb-party" }, rep, h("span", { class: "key r after", "aria-hidden": "true" })), h("strong", { class: "sb-num", "data-end": "rw" }, "0"), h("span", { class: "sb-cap" }, held)),
    ),
    h(
      "div",
      { class: "sb-bar is-still", role: "img" },
      h("div", { class: "sb-segs" }, SEGS.map((s) => h("span", { class: `sb-seg ${s} is-empty`, "data-seg": s }))),
      h("span", { class: "sb-mid", "aria-hidden": "true" }),
    ),
    h("p", { class: "sb-maj", "aria-hidden": "true" }, h("span", {}, "")),
    h(
      "div",
      { class: "sb-legend" },
      h("ul", { class: "sb-lg", "aria-label": dem }, h("li", { class: "sb-lg-k" }, dem), ["dw", "d3", "d2", "d1"].map(legendItem)),
      h("ul", { class: "sb-lg", "aria-label": rep }, h("li", { class: "sb-lg-k" }, rep), ["rw", "r3", "r2", "r1"].map(legendItem)),
      h("ul", { class: "sb-lg", "aria-label": say("Neither side yet") }, h("li", { class: "sb-lg-k", "aria-hidden": "true" }), ["tu", "ow", "o"].map(legendItem)),
    ),
    h("p", { class: "live-small sb-note" }),
  );
}

// "PA-07, NY-17, CA-13 and 44 more", closest races first.
function raceList(ids, data, N, max = 10) {
  const close = (id) => {
    const r = data.races[id];
    const p = typeof r?.p_live === "number" ? r.p_live : typeof r?.p_pre === "number" ? r.p_pre : 0.5;
    return Math.abs(p - 0.5);
  };
  const sorted = [...ids].sort((a, b) => close(a) - close(b) || a.localeCompare(b));
  const names = sorted.slice(0, max).map((id) => raceName(N, id, 1));
  const more = sorted.length - names.length;
  return more > 0 ? say("{races} and {n} more##races", { races: names.join(", "), n: more }) : names.join(", ");
}
// "Kiley (Ind.), CA-06": a lone amber sliver should explain itself.
function othersList(ids, data, N) {
  return ids
    .map((id) => {
      const row = N?.[id], r = data.races[id];
      const dSide = typeof r?.p_live === "number" ? r.p_live >= 0.5 : typeof r?.p_pre === "number" ? r.p_pre >= 0.5 : true;
      const who = dSide ? row?.[2] : row?.[4];
      const party = dSide ? row?.[3] : row?.[5];
      const where = raceName(N, id, 1);
      return who ? `${who} (${party === "IND" || party === "I" ? short(party) : party}), ${where}` : where;
    })
    .join("; ");
}

// "Includes 32 not up this year, 2 independents who caucus with Democrats, 11 called"
function wonDetail(sb, s) {
  const c = sb.c;
  const p = s === "dw" ? "D" : s === "rw" ? "R" : null;
  if (!p) {
    const ids = sb.races.ow;
    return ids.length ? say("Includes {races}##seats won by neither party", { races: ids.map((id) => raceName(sb.N, id, 1)).join(", ") }) : "";
  }
  const held = n(c.not_up?.[p]), caucus = caucusing(c, p), fixed = n(c.fixed?.[p]), called = n(c.called?.[p]);
  const v = { n: int(caucus) };
  const bits = [
    held ? say("{n} not up this year##seats, in a list of what a party's seats include", { n: int(held) }) : "",
    !caucus ? ""
      : p === "D" ? say(caucus === 1 ? "{n} independent who caucuses with Democrats" : "{n} independents who caucus with Democrats", v)
        : say(caucus === 1 ? "{n} independent who caucuses with Republicans" : "{n} independents who caucus with Republicans", v),
    fixed ? say("{n} uncontested##seats, in a list of what a party's seats include", { n: int(fixed) }) : "",
    called ? say("{n} called##seats, in a list of what a party's seats include", { n: int(called) }) : "",
  ].filter(Boolean);
  return bits.length ? say("Includes {list}##list: 32 not up this year, 2 independents who caucus with Democrats, 11 called", { list: bits.join(", ") }) : "";
}

/** Fill or update a bar from seatBuckets(). */
export function paintSeats(block, sb, data, N) {
  if (!block || !sb) return;
  const { key, c, count, races, total, runoffs } = sb;
  sb.N = N;
  const bar = block.querySelector(".sb-bar");
  let left = 0;
  for (const s of SEGS) {
    const el = block.querySelector(`.sb-seg[data-seg="${s}"]`);
    const x = count[s];
    const w = total ? (100 * x) / total : 0;
    el.style.left = `${left.toFixed(4)}%`;
    el.style.width = `${w.toFixed(4)}%`;
    left += w;
    el.classList.toggle("is-empty", !x);
    el.classList.toggle("no-races", !races[s].length);
    if (x) {
      el.dataset.tipValue = `${seats(key, x)} · ${segLabel(s, runoffs)}`;
      el.dataset.tipLabel =
        s === "dw" || s === "rw" || s === "ow" ? wonDetail(sb, s) : s === "o" ? othersList(races.o, data, N) : raceList(races[s], data, N);
    } else {
      delete el.dataset.tipValue;
      delete el.dataset.tipLabel;
    }
  }
  // Sliding in on the first paint would only be noise.
  if (bar.classList.contains("is-still")) requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.remove("is-still")));

  block.querySelector('[data-end="dw"]').textContent = fmtInt(count.dw);
  block.querySelector('[data-end="rw"]').textContent = fmtInt(count.rw);
  block.querySelector(".sb-maj > span").textContent = MAJ[key](c);

  for (const s of SEGS) {
    const li = block.querySelector(`[data-lgi="${s}"]`);
    if (!li) continue;
    const x = count[s];
    li.hidden = (s === "ow" || s === "o") && !x;
    li.classList.toggle("is-zero", !x);
    block.querySelector(`[data-lgn="${s}"]`).textContent = fmtInt(x);
    if (s === "tu") block.querySelector('[data-lgt="tu"]').textContent = runoffs ? TOSS_RUNOFF : TOSS;
    const btn = li.querySelector("button");
    btn.disabled = !races[s].length; // seats not up this year aren't races: nothing to list
    const label = `${segLabel(s, runoffs)}: ${seats(key, x)}`;
    btn.setAttribute("aria-label", races[s].length ? say("{label}. Show these races on the board##label: Lean Democratic: 5 seats", { label }) : label);
  }

  bar.setAttribute(
    "aria-label",
    [
      key === "governor" ? say("Governorships:") : key === "senate" ? say("Senate seats:") : say("House seats:"),
      say("Democrats {n} won or held;", { n: int(count.dw) }),
      say("not yet called, favoring Democrats {solid} solid, {likely} likely, {lean} lean;", { solid: count.d3, likely: count.d2, lean: count.d1 }),
      count.o || count.ow ? say("others {won} won, {favored} favored;", { won: count.ow, favored: count.o }) : "",
      runoffs ? say("toss-up or runoff {n};", { n: count.tu }) : say("toss-up {n};", { n: count.tu }),
      say("favoring Republicans {lean} lean, {likely} likely, {solid} solid;", { lean: count.r1, likely: count.r2, solid: count.r3 }),
      say("Republicans {n} won or held.", { n: int(count.rw) }),
      `${MAJ[key](c)}.`,
    ]
      .filter(Boolean)
      .join(" "),
  );

  const notUp = sum(c.not_up), fixed = sum(c.fixed), caucus = caucusing(c, "D");
  const included = { seats: seats(key, notUp), n: int(fixed) };
  const note = [
    notUp && fixed ? say("Won or held includes {seats} not up this year and {n} uncontested.", included)
      : notUp ? say("Won or held includes {seats} not up this year.", included)
        : fixed ? say("Won or held includes {n} uncontested.", included) : "",
    caucus ? say(caucus === 1 ? "The Democrats' {total} include {n} independent who caucuses with them." : "The Democrats' {total} include {n} independents who caucus with them.", { total: fmtInt(count.dw), n: caucus }) : "",
    sb.usePre ? say("Too few simulations fit the calls so far, so the stripes use the forecast from before results.") : "",
  ].filter(Boolean);
  block.querySelector(".sb-note").textContent = note.join(" ");
}

// A click on a segment or a legend entry narrows the results board to those races.
document.addEventListener("click", (e) => {
  const t = e.target.closest?.(".sb-seg[data-seg], [data-seg-pick]");
  const block = t?.closest(".sb[data-sb]");
  if (!t || !block || t.disabled || t.classList.contains("is-empty") || t.classList.contains("no-races")) return;
  const seg = t.dataset.seg ?? t.dataset.segPick;
  document.dispatchEvent(new CustomEvent("midterms:board", { detail: { chamber: block.dataset.sb, seg } }));
});

