// /results/: every race on election night, from live.json's `races` (never
// `events`, which keeps only the newest 120). Senate, governors or House;
// filtered to called, counting, not yet, changed hands or upsets; narrowed by
// a state, district or candidate. The view lives in the URL
// (?chamber=house&show=flips&q=PA), so it can be linked and survives a reload.
import { STATES, surname } from "../lib/format.js";
import { say } from "./say.js";
import { decimal, pct, percent } from "./words.js";
import {
  h, ID, COUNTING, RUNOFF, TIED, UPSET, SAME_PARTY, DISPUTED, DISPUTE, SIDE, tag, calledOn, earlyReturns, reporting, reportingText,
  raceName, raceLink, sideName, sideLabel, winnerName, winnerParty, partyKey, wins, leads, uncontested, versus, forecastGave,
  gainText, decided, windowOf, closingText, stateOf, expectations, fileText, n, SEGS, segOf, wonSeg, segLabel,
  topTwo, candName, pairText, settled, voteLead, pairLead, votesText, marginText, ranked, allCalled, runoffDay,
} from "./live-util.js";

const VIEWS = { senate: "Senate", governor: "Governors", house: "House" };
const SHOWS = ["all", "called", "counting", "awaiting", "flips", "upsets"];
const has = (o, k) => typeof k === "string" && Object.hasOwn(o, k);

// seg: one segment of a seat bar ("d1": Lean Democratic), picked on the bar.
const ui = { chamber: "senate", show: "all", q: "", seg: "" };
let wired = null;
let args = null;

function readURL() {
  const p = new URLSearchParams(location.search);
  if (has(VIEWS, p.get("chamber"))) ui.chamber = p.get("chamber");
  if (SHOWS.includes(p.get("show"))) ui.show = p.get("show");
  ui.q = (p.get("q") ?? "").slice(0, 60);
  ui.seg = SEGS.includes(p.get("seg")) ? p.get("seg") : "";
}
function writeURL() {
  const p = new URLSearchParams();
  if (ui.chamber !== "senate") p.set("chamber", ui.chamber);
  if (ui.show !== "all") p.set("show", ui.show);
  if (ui.q.trim()) p.set("q", ui.q.trim());
  if (ui.seg) p.set("seg", ui.seg);
  const qs = p.toString();
  history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
}

function paintControls(box) {
  box.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === ui.chamber)));
  box.querySelectorAll("[data-show]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === ui.show)));
  box.querySelectorAll("[data-map-for]").forEach((m) => (m.hidden = m.dataset.mapFor !== ui.chamber));
}
function changed(box) {
  writeURL();
  paintControls(box);
  if (args) draw(box, ...args);
}
function wire(box) {
  if (wired === box) return;
  wired = box;
  readURL();
  box.addEventListener("click", (e) => {
    const v = e.target.closest?.("button[data-view]");
    if (v && box.contains(v) && has(VIEWS, v.dataset.view)) {
      if (ui.chamber !== v.dataset.view) ui.seg = "";
      ui.chamber = v.dataset.view;
      return changed(box);
    }
    if (e.target.closest?.("[data-seg-clear]") && box.contains(e.target)) {
      ui.seg = "";
      return changed(box);
    }
    const s = e.target.closest?.("button[data-show]");
    if (s && box.contains(s) && SHOWS.includes(s.dataset.show)) {
      ui.show = s.dataset.show;
      changed(box);
    }
  });
  const q = box.querySelector("[data-board-q]");
  if (q) {
    q.value = ui.q;
    let timer;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        ui.q = q.value.slice(0, 60);
        changed(box);
      }, 150);
    });
  }
  // A seat bar's segment was picked: list those races here.
  document.addEventListener("midterms:board", (e) => {
    const { chamber, seg } = e.detail ?? {};
    if (!has(VIEWS, chamber) || !SEGS.includes(seg)) return;
    Object.assign(ui, { chamber, seg, show: "all", q: "" });
    if (q) q.value = "";
    changed(box);
    box.scrollIntoView({ block: "start" });
  });
  paintControls(box);
}

// --- which races -------------------------------------------------------------

const closeness = (r) => (typeof r.p_pre === "number" ? Math.abs(r.p_pre - 0.5) : 1);
const byClose = (a, b) => closeness(a[1]) - closeness(b[1]) || a[0].localeCompare(b[0]);
const calledAt = (r) => (typeof r.called_at === "string" ? Date.parse(r.called_at) || 0 : 0);
const byCalled = (a, b) => calledAt(b[1]) - calledAt(a[1]) || byClose(a, b);

// "PA", "pa-7", "PA 07", "Pennsylvania", "Fetterman": every word has to match.
// Names only the live file has count too: a winner outside our sides
// (Scalise) and a first round's top two.
const liveNames = (r) =>
  [r?.winner_name, ...(Array.isArray(r?.top_two) ? r.top_two.map((c) => c?.name) : [])].filter((x) => typeof x === "string");
function matcher(q, N, races) {
  const whole = q.trim().toLowerCase();
  if (!whole) return () => true;
  const dist = /^([a-z]{2})[\s-]?(\d{1,2}|al)$/.exec(whole);
  if (dist) {
    const want = `house:${dist[1]}-${dist[2] === "al" ? "al" : dist[2].padStart(2, "0")}`;
    return (id) => id.toLowerCase() === want;
  }
  const terms = whole.split(/[\s,]+/).filter(Boolean).slice(0, 6);
  return (id) => {
    const st = (stateOf(id) ?? "").toLowerCase();
    const row = N?.[id] ?? [];
    const hay = [STATES[st.toUpperCase()] ?? "", row[0] ?? "", row[1] ?? "", row[2] ?? "", row[4] ?? "", ...liveNames(races?.[id])].join(" ").toLowerCase();
    return terms.every((t) => (/^[a-z]{2}$/.test(t) ? st === t || hay.split(/[^a-z']+/).includes(t) : hay.includes(t)));
  };
}

// --- one row -----------------------------------------------------------------

// No margin in the file, none shown: the pipeline leaves it out where it would
// mislead (a first round, or a side it couldn't find in the count), so none is
// worked out from the votes here (MIDTERMS2026, Nov 4). The lead in votes
// follows the same rule (live-util.js voteLead).
function count(r) {
  const m = typeof r.margin === "number" && Number.isFinite(r.margin) ? r.margin : null;
  return { m, lead: m == null ? null : voteLead(r), rep: reportingText(r) }; // "45% reporting" or "early returns"
}
/** "1,658 votes": the gap within a top_two, for the shares line, or null. */
function apart(r) {
  const pl = pairLead(r);
  return pl && pl.by > 0 ? votesText(pl.by) : null;
}
/** "D+18.0, or 751,813 votes, with 89% reporting.": a margin and, if there is
 *  one, the `lead` in votes; or a first round's shares and the `gap` in votes.
 *  Where there are votes, there is a word on how much is in (reportingText). */
function counted(r, count, { lead, gap }) {
  const early = earlyReturns(r), share = early ? null : reporting(r.pct_reporting);
  const v = { count, votes: lead ?? gap, share };
  if (lead) {
    return early ? say("{count}, or {votes}, in early returns.##count is a margin: D+18.0", v)
      : say("{count}, or {votes}, with {share} reporting.##count is a margin: D+18.0, or 751,813 votes, with 89% reporting.", v);
  }
  if (gap) {
    return early ? say("{count}, {votes} apart, in early returns.##count is a list of shares: Moore 33.1%, Firment 20.8%", v)
      : say("{count}, {votes} apart, with {share} reporting.##count is a list of shares: Moore 33.1%, Firment 20.8%", v);
  }
  return early ? say("{count} in early returns.##count is a margin or a list of shares: D+18.0", v)
    : share ? say("{count} with {share} reporting.##count is a margin or a list of shares: D+18.0 with 89% reporting.", v) : `${count}.`;
}
/** A race still counting: "Colom (D) leads by 1,795 votes (0.2 points)", "Tied",
 *  a first round's "Moore (D) leads by 1,658 votes", or null. */
function leadText(r, N, id, c, t2) {
  if (c.m != null) {
    const side = c.lead ? c.lead.side : Math.abs(c.m) < 0.05 ? null : c.m > 0 ? "D" : "R";
    if (!side) return TIED;
    const v = { who: sideName(N, id, side) ?? SIDE[side], points: decimal(Math.abs(c.m).toFixed(1)) };
    if (!c.lead) return say("{who} leads by {points} points", v);
    v.votes = votesText(c.lead.by, ranked(N, id));
    return Math.abs(c.m) < 0.05 ? say("{who} leads by {votes} (under 0.1 points)", v) : say("{who} leads by {votes} ({points} points)", v);
  }
  if (!t2?.length) return null;
  const pl = pairLead(r);
  if (!pl) return leads(candName(t2[0]));
  return pl.by ? say("{who} leads by {votes}", { who: candName(pl.first), votes: votesText(pl.by) }) : TIED;
}
/** A first round's count: "Moore 33.1%, Firment 20.8%", or null. */
function shares(r, t2) {
  const v = r.votes && typeof r.votes === "object" ? r.votes : null;
  const total = v ? n(v.D) + n(v.R) + n(v.other) : 0;
  if (!t2?.length || total <= 0 || !t2.every((c) => n(c.votes) > 0 && n(c.votes) <= total)) return null;
  return t2.map((c) => `${surname(c.name)} ${percent(`${decimal(((100 * n(c.votes)) / total).toFixed(1))}%`)}`).join(", ");
}
function chance(r, N, id) {
  // The forecast is for our D-side against our R-side, which a first round isn't.
  if (topTwo(r)) return null;
  const pre = typeof r.p_pre === "number" ? r.p_pre : null;
  const live = typeof r.p_live === "number" ? r.p_live : pre;
  if (live == null) return null;
  const side = live >= 0.5 ? "D" : "R";
  const who = sideName(N, id, side) ?? (side === "D" ? say("The D-side##the Democrats' side of a race, in place of a name") : say("The R-side##the Republicans' side of a race, in place of a name"));
  const p = side === "D" ? live : 1 - live;
  const pp = pre == null ? null : side === "D" ? pre : 1 - pre;
  if (pp == null || Math.abs(p - pp) < 0.005) return say("Forecast: {who} {chance}.", { who, chance: pct(p) });
  return say("Chance given the calls so far: {who} {chance} ({before} before results).", { who, chance: pct(p), before: pct(pp) });
}

function row(id, r, data, N) {
  const ch = id.split(":")[0];
  const st = r.status;
  const cls = ["brow", `s-${st}`];
  const vs = versus([sideName(N, id, "D"), sideName(N, id, "R")].filter(Boolean));
  const t2 = topTwo(r);
  let main = [];
  const sub = [];

  if (decided(r) && r.winner) {
    // An uncontested seat with a count between two candidates: who won or leads it.
    const s = st === "uncontested" ? settled(r, (x) => winnerName(N, id, x, r), allCalled(data)) : null;
    const party = s?.party ?? winnerParty(r, N, id);
    const who = winnerName(N, id, r.winner, r);
    main = [
      h("span", { class: `key ${partyKey(party)}`, "aria-hidden": "true" }),
      h("strong", {}, s ? s.text : st === "uncontested" ? uncontested(who) : wins(who)),
      st === "called" && r.called_at ? h("span", { class: "brow-when" }, ` · ${calledOn(r.called_at)}`) : null,
      s?.at ? h("span", { class: "brow-when" }, ` · ${calledOn(s.at)}`) : null,
      s?.same ? h("span", { class: "brow-when" }, " · ", h("span", { class: "nowrap" }, SAME_PARTY)) : null,
      r.called_by === "wikipedia" ? h("span", { class: "brow-when" }, " ", say("per Wikipedia##follows when the race was called: called Nov 4, 2:35 a.m. ET per Wikipedia")) : null,
      r.flip === true ? tag(gainText(party, r.held), "gain") : null,
      r.upset === true ? tag(UPSET, "upset") : null,
    ];
    if (r.flip === true) cls.push("flip");
    if (r.upset === true) cls.push("upset");
    if (st === "called" && typeof r.p_pre === "number" && (r.winner === "D" || r.winner === "R")) {
      const pw = r.winner === "D" ? r.p_pre : 1 - r.p_pre;
      sub.push(forecastGave(sideName(N, id, r.winner), pct(pw)));
    }
    // The count goes on after a call.
    const c = count(r);
    if (c.m != null) {
      const lead = c.lead?.side ? votesText(c.lead.by, ranked(N, id)) : null;
      sub.push(counted(r, marginText(c.m, c.lead, sideLabel(N, id, "D"), sideLabel(N, id, "R")), { lead }));
    } else if (shares(r, t2)) {
      const held = runoffDay(r), line = counted(r, shares(r, t2), { gap: apart(r) });
      sub.push(held ? say("{day} runoff: {count}##Dec 12 runoff: Firment 60.4%, Moore 39.6%, 34,000 votes apart.", { day: held, count: line }) : line);
    }
  } else if (st === "counting") {
    const c = count(r);
    const lead = leadText(r, N, id, c, t2);
    main = [
      h("strong", {}, COUNTING),
      c.rep ? ` · ${c.rep}` : "",
      lead ? ` · ${lead}` : "",
      r.disputed === true ? tag(DISPUTED) : null,
    ];
    const ch2 = chance(r, N, id);
    if (ch2) sub.push(ch2);
    if (t2 && shares(r, t2)) sub.push(say("So far: {shares}. A majority wins outright; otherwise the top two meet in a runoff.", { shares: shares(r, t2) }));
    sub.push(say("Early returns can mislead."));
    if (r.disputed === true) sub.push(DISPUTE);
  } else if (st === "runoff") {
    // A first round's pair is its top two, never our sides; an unusable list names no one.
    const pair = t2 ? pairText(t2) : vs;
    main = [h("strong", {}, RUNOFF), pair ? ` · ${pair}` : ""];
    if (t2 && shares(r, t2)) {
      const v = { shares: shares(r, t2), votes: apart(r) };
      sub.push(v.votes ? say("First round: {shares}, {votes} apart.", v) : say("First round: {shares}.", v));
    }
  } else {
    const w = windowOf(data, id);
    main = [h("span", {}, closingText(w))];
    if (vs) sub.push(`${vs}.`);
    const ch2 = chance(r, N, id);
    if (ch2) sub.push(ch2);
    if (w?.note) sub.push(`${w.note}.`);
  }

  const nm = N?.[id];
  return h(
    "li",
    { class: cls.join(" "), "data-anchor": id },
    h(
      "div",
      { class: "brow-race" },
      h("span", { class: "brow-name" }, raceLink(N, id, 1)),
      ch === "house" && nm?.[0] ? h("span", { class: "brow-title" }, raceName(N, id)) : null,
    ),
    h("div", { class: "brow-what" }, h("p", { class: "brow-main" }, main), sub.length ? h("p", { class: "brow-sub" }, sub.join(" ")) : null),
  );
}

// --- the board -----------------------------------------------------------------

const CLOSEST = say("Closest races first, by the forecast.");
const GROUPS = [
  ["counting", COUNTING, CLOSEST],
  ["called", say("Called##heading: the races that have been called"), say("Newest call first.")],
  ["runoff", RUNOFF, ""],
  ["awaiting", say("Not yet##heading: the races with no votes counted yet"), CLOSEST],
  ["uncontested", say("Uncontested"), say("Settled for one party before Election Day.")],
];
const EMPTY = {
  all: say("No race matches that."),
  called: say("No race has been called yet."),
  counting: say("No race is counting right now."),
  awaiting: say("Every race has votes counted."),
  flips: say("No seat has changed hands yet."),
  upsets: say("No upsets so far."),
};
const EMPTY_OVER = { flips: say("No seat changed hands."), upsets: say("No upsets.") }; // once every race is called

function draw(box, data, N) {
  const out = box.querySelector("[data-board-list]");
  if (!out) return;
  const match = matcher(ui.q, N, data.races);
  const usePre = data.chambers?.[ui.chamber]?.live?.reliable === false;
  const inSeg = (id, r) => !ui.seg || (decided(r) ? wonSeg(id, r, N) : segOf(id, r, N, usePre)) === ui.seg;
  const all = Object.entries(data.races ?? {}).filter(
    ([id, r]) => ID.test(id) && id.startsWith(`${ui.chamber}:`) && r && typeof r === "object" && match(id) && inSeg(id, r),
  );
  const pill = box.querySelector("[data-board-seg]");
  if (pill) {
    pill.hidden = !ui.seg;
    if (ui.seg) {
      const runoffs = all.filter(([, r]) => r.status === "runoff").length;
      pill.querySelector("[data-board-seg-name]").textContent = say(all.length === 1 ? "{segment} ({n} race)" : "{segment} ({n} races)", { segment: segLabel(ui.seg, runoffs), n: all.length });
    }
  }
  const g = Object.fromEntries(GROUPS.map(([k]) => [k, []]));
  for (const e of all) (g[e[1].status] ?? g.awaiting).push(e);
  g.counting.sort(byClose);
  g.called.sort(byCalled);
  g.runoff.sort(byClose);
  g.awaiting.sort(byClose);
  g.uncontested.sort((a, b) => a[0].localeCompare(b[0]));
  const flips = all.filter(([, r]) => r.flip === true && decided(r)).sort(byCalled);
  const order = new Map((Array.isArray(data.chambers?.[ui.chamber]?.upsets) ? data.chambers[ui.chamber].upsets : []).map((id, i) => [id, i]));
  const upsets = all
    .filter(([, r]) => r.upset === true && r.status === "called")
    .sort((a, b) => (order.get(a[0]) ?? 1e9) - (order.get(b[0]) ?? 1e9) || byCalled(a, b));

  const counts = { all: all.length, called: g.called.length, counting: g.counting.length, awaiting: g.awaiting.length, flips: flips.length, upsets: upsets.length };
  box.querySelectorAll("[data-ct]").forEach((el) => (el.textContent = String(counts[el.dataset.ct] ?? "")));

  const list = (rows) => h("ol", { class: "brows" }, rows.map(([id, r]) => row(id, r, data, N)));
  let body;
  if (ui.show === "all") {
    const parts = GROUPS.filter(([k]) => g[k].length).map(([k, title, note]) =>
      h("section", { class: "bgroup" }, h("h3", { "data-anchor": `group:${k}` }, `${title} `, h("span", { class: "bgroup-n" }, String(g[k].length))), note ? h("p", { class: "live-small" }, note) : null, list(g[k])),
    );
    body = parts.length ? parts : [h("p", { class: "board-empty" }, EMPTY.all)];
  } else {
    const rows = ui.show === "flips" ? flips : ui.show === "upsets" ? upsets : g[ui.show];
    body = rows.length ? [list(rows)] : [h("p", { class: "board-empty" }, ui.q.trim() ? EMPTY.all : ((allCalled(data) && EMPTY_OVER[ui.show]) || EMPTY[ui.show]))];
    if (ui.show === "flips" && typeof data.held_note === "string" && data.held_note) body.push(h("p", { class: "live-small board-foot" }, fileText(data.held_note)));
  }
  out.replaceChildren(expectations(), ...body);
}

export function renderBoard(box, data, N) {
  wire(box);
  args = [data, N];
  box.querySelector("[data-board-wait]")?.setAttribute("hidden", "");
  box.querySelector("[data-board-main]")?.removeAttribute("hidden");
  draw(box, data, N);
}
