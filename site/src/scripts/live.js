// Election night: live results on the home, chamber, race and results pages.
//
// Two copies of one file (contract: docs/site-data.md, "live.json (election
// night)"): /live.json, which the server rewrites every minute from civicAPI
// (midterms-live.service), and /live-build.json, the copy the refresh commits
// to data/site/live.json, as of this build. While the page is visible it asks
// for both every 30 seconds and shows whichever is newer, so if the server's
// job stops, the committed copy takes over.
//
// Everything in the file is third-party text. It only ever goes into the page
// as text (never as HTML), and links are built from race ids that match the
// id pattern, never from URLs in the data. Fields added on election night
// (held, party, flip, gains, losses, flips, polls_close, held_note, top_two) are all
// optional here: without them the page shows what it can.
import { file, url } from "./words.js";
import { say } from "./say.js";
import { decimal, pct, pct1, percent, sayNodes } from "./words.js";
import {
  h, ID, TITLE, BOARD, COUNTING, RUNOFF, SAME_PARTY, UPSET, DISPUTED, DISPUTE, SIDE, clock, day, dayClock, calledOn, et, stamp, n, int, fmtInt, reportingText, tag, credit, expectations,
  raceLink, winnerName, gainText, setSkew, schedule, closeClock, closingSource, nextClosing, closedCount, stale,
  majorityLine, changedLine, medianLine, beforeResults, democratsHad, seatBuckets, sources, tally, topTwo, candName, pairText, partyKey, otherName, settled, shortTag,
  voteLead, pairLead, votesText, marginText, allCalled, firstWon, runoffDay, wins,
} from "./live-util.js";
import { renderBoard } from "./live-board.js";
import { renderHero } from "./live-hero.js";
import { renderGauges } from "./live-gauges.js";
import { seatBlock, paintSeats } from "./live-seats.js";
import { paintMaps } from "./live-maps.js";

const SOURCES = [file("/live.json"), file("/live-build.json")];
// Simulated nights (tests/fixtures/live/, fixture: true) render only on a local preview.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const EVERY = 30 * 1000;
const FIRST = 8; // calls listed before "earlier calls"

// --- data --------------------------------------------------------------------

async function get(u) {
  try {
    const r = await fetch(u, { cache: "no-cache" });
    const date = Date.parse(r.headers.get("Date") ?? "");
    if (!Number.isNaN(date)) setSkew(date - Date.now());
    if (!r.ok) return null;
    const d = await r.json();
    const ok =
      d && typeof d === "object" && typeof d.generated === "string" &&
      d.races && typeof d.races === "object" && d.chambers && typeof d.chambers === "object";
    return ok && (!d.fixture || LOCAL) ? d : null;
  } catch {
    return null;
  }
}
async function latest() {
  const got = (await Promise.all(SOURCES.map(get))).filter(Boolean);
  got.sort((a, b) => (a.generated < b.generated ? 1 : a.generated > b.generated ? -1 : 0)); // ISO UTC sorts as time
  return got[0] ?? null;
}
let names = null;
async function index() {
  if (!names) {
    try {
      const r = await fetch(file("/race-index.json"));
      if (r.ok) names = await r.json();
    } catch {}
  }
  return names;
}

// --- shared pieces -----------------------------------------------------------

/** "Results feed delayed — last update 9:31 p.m. ET": kept current by paintDelay(). */
const delayNote = () => h("p", { class: "live-delay", role: "status", "data-live-delay": true, hidden: true });
const boardLink = (text) => h("a", { class: "btn primary live-board-link", href: BOARD }, text);

// --- chambers (home and chamber pages) ---------------------------------------

// What the bar shows, for a screen reader: "Chance of winning the House, given
// the races called so far: Democrats 51%, Republicans 49%".
function oddsLabel(key, over, chances) {
  const v = { chances };
  if (key === "house") return over ? say("Chance of winning the House, with every race called: {chances}", v) : say("Chance of winning the House, given the races called so far: {chances}", v);
  if (key === "senate") return over ? say("Chance of winning the Senate, with every race called: {chances}", v) : say("Chance of winning the Senate, given the races called so far: {chances}", v);
  return over ? say("Chance of winning a majority of governorships, with every race called: {chances}", v) : say("Chance of winning a majority of governorships, given the races called so far: {chances}", v);
}
function oddsBar(segs, label) {
  const shown = segs.filter((s) => n(s.p) > 0.0005);
  return h(
    "div",
    { class: "odds-bar", role: "img", "aria-label": label(shown.map((s) => `${s.name} ${pct(s.p)}`).join(", ")) },
    shown.map((s) =>
      h(
        "span",
        { class: s.k + (s.p < 0.12 ? " tight" : ""), style: `flex:${n(s.p)} 1 0`, "data-tip-value": pct(s.p, 1), "data-tip-label": s.name },
        s.p >= 0.12 ? pct(s.p) : "",
      ),
    ),
  );
}
// The likelier party's chance is the big figure; the other is set smaller.
const fig = (p, other) => h("div", { class: n(p) < n(other) ? "hero-fig lesser" : "hero-fig" }, h("bdi", { dir: "ltr" }, pct1(p).replace(/[\s%\u2066\u2069]/g, ""), h("span", { class: "unit" }, "%")));

// The same seat bar as /results/, smaller: seats won or held, then the races
// not yet called by how strongly they lean, with the majority in the middle.
function cardSeats(key, c, data, N) {
  const el = seatBlock(key, { compact: true });
  paintSeats(el, seatBuckets(key, data, N), data, N);
  return [el, majorityLine(key, c), changedLine(key, c)];
}

function chamberCard(key, c, N, data) {
  const L = c.live ?? {}, P = c.pre ?? {};
  const pc = L.p_control ?? {}, pp = P.p_control ?? {};
  const dem = say("Democrats"), rep = say("Republicans");
  const unclearName = key === "governor" ? say("25–25 split") : say("Neither party (an uncommitted independent decides)");
  const sub = key === "senate" ? say("51 for Democrats; 50 + Vance for Republicans") : key === "governor" ? say("{n} of 50 for a majority##governorships a party needs", { n: c.majority }) : say("{n} seats for control##seats in the House a party needs", { n: c.majority });
  const fav = c.favorites ?? {};
  const ups = (Array.isArray(c.upsets) ? c.upsets : []).filter((id) => ID.test(id));
  const over = allCalled(data);
  const races = ups.slice(0, 8).flatMap((id, i) => [i ? ", " : "", raceLink(N, id, 1)]);
  return h(
    "article",
    { class: "card live-card" },
    h("header", { class: "live-card-head" }, h("h3", {}, h("a", { href: url(`/${key}/`) }, TITLE[key])), h("span", { class: "live-small" }, sub)),
    L.reliable === false
      ? h(
          "p",
          { class: "live-unreliable" },
          say("Too few simulations fit the calls so far to give a steady chance (an effective {ess} of {n}).", { ess: fmtInt(L.ess), n: int(L.draws) }),
          " ",
          democratsHad(pp),
        )
      : [
          h(
            "div",
            { class: "live-odds" },
            h("div", {}, h("div", { class: "live-party" }, h("span", { class: "key d" }), dem), fig(pc.D, pc.R)),
            h("div", { class: "right" }, h("div", { class: "live-party" }, rep, h("span", { class: "key r after" })), fig(pc.R, pc.D)),
          ),
          oddsBar(
            [
              { k: "d", p: pc.D, name: dem },
              { k: "x", p: pc.unclear ?? 0, name: unclearName },
              { k: "r", p: pc.R, name: rep },
            ],
            (chances) => oddsLabel(key, over, chances),
          ),
          h("p", { class: "live-small" }, over ? say("Chance of control with every race called.") : say("Chance of control given the races called so far."), " ", beforeResults(pp)),
        ],
    cardSeats(key, c, data, N),
    L.seats ? h("p", { class: "live-seats" }, medianLine((v) => say("Democrats' median now: {seats}", v), key, L.seats)) : null,
    fav.called
      ? h(
          "p",
          { class: "live-small" },
          say("The forecast's favorite won {won} of {n} called races.", { won: fav.won, n: fav.called }),
          " ",
          ups.length > 8
            ? sayNodes((v) => say("Upsets: {races} and {n} more.", v), { races, n: ups.length - 8 })
            : ups.length ? sayNodes((v) => say("Upsets: {races}.", v), { races }) : over ? say("No upsets.") : say("No upsets so far."),
        )
      : null,
  );
}

const LATEST = { house: say("Latest House calls"), senate: say("Latest Senate calls"), governor: say("Latest Governorships calls") };
function ticker(data, N, chambers) {
  const evs = (Array.isArray(data.events) ? data.events : []).filter((e) => e && ID.test(e.race) && chambers.includes(e.race.split(":")[0]));
  if (!evs.length) return null;
  const row = (e) => {
    const ch = e.race.split(":")[0];
    const who = winnerName(N, e.race, e.winner, data.races[e.race]);
    const gone = e.type === "retracted";
    const lead = gone ? say("Call withdrawn") : e.type === "changed" ? say("Call changed: {who} wins", { who }) : wins(who);
    const after = e.after?.[ch], chance = pct1(after);
    const flip = e.flip === true && !gone;
    return h(
      "li",
      { class: [e.upset && !gone ? "is-upset" : "", flip ? "is-flip" : ""].filter(Boolean).join(" ") || null },
      h("time", { class: "live-t", datetime: e.t }, day(e.t), h("br"), clock(e.t)),
      h(
        "div",
        {},
        h(
          "div",
          { class: "live-ev-race" },
          raceLink(N, e.race, 0),
          flip ? tag(gainText(e.party, data.races[e.race]?.held), "gain") : null,
          e.upset && !gone ? tag(UPSET, "upset") : null,
        ),
        h(
          "div",
          { class: "live-ev-what" },
          lead,
          typeof e.p_winner_pre === "number" && !gone ? [" · ", say("the forecast gave {chance}##the winner, before results", { chance: pct(e.p_winner_pre) })] : "",
          typeof after !== "number" ? "" : [
            " · ",
            ch === "house" ? say("Democrats' House chance {chance}##of a House majority, once this race was called", { chance })
              : ch === "senate" ? say("Democrats' Senate chance {chance}##of control of the Senate, once this race was called", { chance })
                : say("Democrats' governorships chance {chance}##of a majority of governorships, once this race was called", { chance }),
          ],
        ),
      ),
    );
  };
  const first = evs.slice(0, FIRST), rest = evs.slice(FIRST);
  return h(
    "div",
    { class: "live-ticker" },
    h("h3", {}, chambers.length > 1 ? say("Latest calls") : LATEST[chambers[0]], h("span", { class: "live-small" }, " · ", say("Eastern time"))),
    expectations(),
    h("ol", { class: "live-events" }, first.map(row)),
    rest.length ? h("details", { class: "live-more" }, h("summary", {}, say("{n} earlier##a button that shows the calls before these", { n: rest.length })), h("ol", { class: "live-events" }, rest.map(row))) : null,
    h("p", { class: "live-small live-more-link" }, h("a", { href: BOARD }, say("Every call, race by race, on the results board →"))),
  );
}

function chambersView(box, data, N, chambers) {
  const done = data.status === "complete";
  const withTicker = box.dataset.ticker === "1";
  const withLink = box.dataset.boardLink !== "0";
  return h(
    "div",
    {},
    h(
      "div",
      { class: "live-head" },
      h("p", { class: "eyebrow live-eyebrow" }, h("span", { class: "live-dot", "aria-hidden": "true" }), done ? say("Election results") : say("Live · election night")),
      data.fixture ? h("p", { class: "live-fixture" }, say("Simulated night: test data, not real results")) : null,
      h(
        "div",
        { class: "live-head-row" },
        h("h2", {}, done ? say("The results") : say("Results so far")),
        withLink ? boardLink(done ? say("Every race →") : say("Every race, live →")) : null,
      ),
      h("p", { class: "live-status" }, tally(data)),
      delayNote(),
      done ? null : h("div", { "data-live-next": true }, nextClosing(data)),
    ),
    h("div", { class: "live-grid" }, chambers.map((k) => chamberCard(k, data.chambers[k], N, data))),
    withTicker ? ticker(data, N, chambers) : null,
    h("p", { class: "live-small live-credit" }, sources(data)),
  );
}

function awaiting(box, data) {
  const sch = schedule(data);
  const withLink = box.dataset.boardLink !== "0";
  return h(
    "div",
    { class: "card live-await" },
    h("p", { class: "eyebrow live-eyebrow" }, h("span", { class: "live-dot", "aria-hidden": "true" }), say("Election night")),
    h("p", {}, say("Polls close from 6 p.m. ET. Results and race calls will appear here as they come in, and the page updates itself every 30 seconds.")),
    delayNote(),
    h("div", { "data-live-next": true }, nextClosing(data)),
    sch.length
      ? h(
          "details",
          { class: "live-sched" },
          h("summary", {}, say("When the polls close, state by state")),
          h("ol", {}, sch.map((s) => h("li", {}, h("strong", {}, et(closeClock(s.t))), h("span", {}, s.text)))),
          typeof data.polls_close?.source?.name === "string" ? h("p", { class: "live-small" }, closingSource(data.polls_close.source)) : null,
        )
      : null,
    withLink ? h("p", {}, boardLink(say("The results board →"))) : null,
    h("p", { class: "live-small" }, credit()),
  );
}

// --- one race (race pages) ---------------------------------------------------

function raceBanner(box, data) {
  const id = box.dataset.race;
  const r = data.races?.[id];
  if (!r || typeof r !== "object" || data.status === "awaiting") return null;
  const side = {
    D: { name: box.dataset.dname, tag: shortTag(box.dataset.dtag), key: box.dataset.dkey, label: box.dataset.dlabel },
    R: { name: box.dataset.rname, tag: shortTag(box.dataset.rtag), key: box.dataset.rkey, label: box.dataset.rlabel },
  };
  const who = (s) => (side[s]?.name ? `${side[s].name} (${side[s].tag})` : otherName(r) ?? say("Another candidate##stands in for a name we don't have: Another candidate wins"));
  const called = r.status === "called";
  // A first round (Louisiana's House): the top two, not our sides, are the race.
  const t2 = topTwo(r);
  // An uncontested seat shows only with a count between two candidates
  // (California's same-party races): who won or leads it.
  const over = allCalled(data);
  const fixed = r.status === "uncontested" ? settled(r, who, over) : null;
  if (r.status === "uncontested" && !fixed) return null;

  let status;
  if (fixed) {
    status = [h("strong", {}, fixed.text), fixed.at ? ` · ${calledOn(fixed.at)}` : "", fixed.same ? [" · ", h("span", { class: "nowrap" }, SAME_PARTY)] : ""];
  } else if (called) {
    const won = h("strong", {}, wins(who(r.winner))), wiki = r.called_by === "wikipedia";
    status = [
      r.called_at ? [won, " · ", wiki ? say("called {when} ET per Wikipedia's results", { when: dayClock(r.called_at) }) : calledOn(r.called_at)]
        : wiki ? sayNodes((v) => say("{won} per Wikipedia's results##won is a sentence: Brown (D) wins", v), { won }) : won,
      r.flip === true ? tag(gainText(r.party, r.held), "gain") : null,
      r.upset ? tag(UPSET, "upset") : null,
    ];
  } else if (r.status === "runoff") {
    status = [h("strong", {}, RUNOFF), pairText(t2) ? ` · ${pairText(t2)}` : ""];
  } else if (r.status === "counting") {
    const rt = reportingText(r);
    status = [h("strong", {}, COUNTING), rt ? ` · ${rt}` : "", r.disputed ? tag(DISPUTED) : null];
  } else {
    status = h("strong", {}, say("No votes counted yet"));
  }

  const v = r.votes && typeof r.votes === "object" ? r.votes : null;
  let total = v ? n(v.D) + n(v.R) + n(v.other) : 0;
  // [name, colour key, votes]: our two sides, or a first round's top two, and
  // everyone else, shown when they have votes.
  let lines = [[who("D"), side.D.key, n(v?.D)], [who("R"), side.R.key, n(v?.R)]], others = n(v?.other);
  if (t2?.length === 2) {
    const two = n(t2[0].votes) + n(t2[1].votes);
    total = Math.max(total, two);
    lines = t2.map((c) => [candName(c), c.party ? partyKey(c.party) : "x", n(c.votes)]);
    others = total - two;
  }
  if (others) lines.push([say("Others##the other candidates together, in a list of votes"), "x", others]);
  const rows = [];
  if (total > 0) {
    for (const [name, k, x] of lines) {
      const share = x / total;
      rows.push(
        h(
          "div",
          { class: "live-vrow" },
          h("span", { class: "nm" }, name),
          h("span", { class: "sh" }, percent(decimal(`${(share * 100).toFixed(1)}%`))),
          h("span", { class: "vt" }, fmtInt(x)),
          h("div", { class: "live-vbar", "aria-hidden": "true" }, h("span", { class: k || "x", style: `width:${(share * 100).toFixed(2)}%` })),
        ),
      );
    }
  }

  // The lead in votes beside the margin in points (a visitor's ask, Nov 5):
  // "Colom (D) leads Hyde-Smith (R) by 1,795 votes · two-party margin D+0.2".
  // Both sides are named because the count is the D-side's votes minus the
  // R-side's, whoever else runs. No margin in the file, no lead (live-util.js).
  const rcv = box.dataset.rcv === "1";
  // Under "Pingree (D) wins", "leads" reads oddly; the count goes on after a
  // call, so a decided race says "is ahead of … so far" (MIDTERMS2026, Nov 5).
  // Once every race is called the counts are finished, and the winner "beat" the
  // other side. Alaska's and Maine's counts are first choices, which alone don't
  // settle the race, so there the leader "led", as would one who didn't win.
  const done = r.status === "called" || r.status === "uncontested";
  const ahead = (a, b, votes, won) =>
    over ? (won && !rcv ? say("{a} beat {b} by {votes}", { a, b, votes }) : say("{a} led {b} by {votes}", { a, b, votes }))
      : done ? say("{a} is ahead of {b} by {votes} so far", { a, b, votes }) : say("{a} leads {b} by {votes}", { a, b, votes });
  const tied = (a, b) => h("strong", {}, say("{a} and {b} are tied", { a, b }));
  let lead = null;
  if (typeof r.margin === "number" && Number.isFinite(r.margin)) {
    const vl = voteLead(r);
    const margin = marginText(r.margin, vl, side.D.label || "D", side.R.label || "R");
    if (!vl) lead = say("Two-party margin: {margin}", { margin });
    else if (!vl.side) lead = sayNodes((v) => say("{tied} at {votes} each##tied is a sentence: Brown (D) and Husted (R) are tied", v), { tied: tied(who("D"), who("R")), votes: votesText(n(v?.D), rcv) });
    else lead = [h("strong", {}, ahead(who(vl.side), who(vl.side === "D" ? "R" : "D"), votesText(vl.by, rcv), vl.side === r.winner)), " · ", h("span", { class: "nowrap" }, say("two-party margin {margin}", { margin }))];
  } else {
    const pl = pairLead(r);
    if (pl) {
      const count = pl.by ? h("strong", {}, ahead(candName(pl.first), candName(pl.second), votesText(pl.by), firstWon(r, pl))) : tied(candName(pl.first), candName(pl.second));
      lead = r.status === "runoff" ? sayNodes((v) => say("First round: {count}##count is a sentence: Moore (D) leads Firment (R) by 1,658 votes", v), { count }) : count;
    }
  }
  // Alaska and Maine rank candidates; first choices are what's counted so far.
  const rcvNote =
    rcv && r.status === "counting" && lead
      ? say("Ranked-choice race: these are first choices. If no one ends up with more than half, the last-place candidate is dropped and those ballots count for their next choice, round by round, which can change the lead.")
      : null;

  const pPre = typeof r.p_pre === "number" ? r.p_pre : null;
  const pLive = typeof r.p_live === "number" ? r.p_live : null;
  let chance = null;
  if (fixed) {
    const p = fixed.same ? t2[0].party : null;
    chance = p === "D" ? say("Both candidates are Democrats, so the seat stays Democratic either way.")
      : p === "R" ? say("Both candidates are Republicans, so the seat stays Republican either way.") : null;
  } else if (called && (r.winner === "D" || r.winner === "R") && pPre != null) {
    const name = side[r.winner].name, odds = pct(r.winner === "D" ? pPre : 1 - pPre);
    chance = name ? say("Before results, the forecast gave {who} {chance}.", { who: name, chance: odds }) : say("Before results, the forecast gave the winner {chance}.", { chance: odds });
  } else if (!called && t2) {
    // The forecast is for our D-side against our R-side, which a first round isn't.
    chance =
      r.status === "runoff"
        ? say("No candidate won a majority, so the top two meet in a runoff.")
        : say("Every candidate is on one ballot: a majority wins outright; otherwise the top two meet in a runoff.");
  } else if (!called && pLive != null) {
    const v = { a: side.D.name || SIDE.D, b: side.R.name || SIDE.R, aNow: pct1(pLive), bNow: pct1(1 - pLive) };
    chance = [
      pPre != null
        ? say("Chance now, given the races called elsewhere: {a} {aNow}, {b} {bNow} (before results: {aBefore} and {bBefore}).##a and b are the candidates: Brown 62.1%, Husted 37.9%", { ...v, aBefore: pct1(pPre), bBefore: pct1(1 - pPre) })
        : say("Chance now, given the races called elsewhere: {a} {aNow}, {b} {bNow}.##a and b are the candidates: Brown 62.1%, Husted 37.9%", v),
      " ",
      say("Only calls move it, not this count: early returns can mislead.##it is the chance of winning"),
      r.disputed ? [" ", DISPUTE] : "",
    ];
  }
  // LA-05 and LA-06: the count above isn't November's.
  const held = runoffDay(r, "long");
  if (held) chance = [say("This count is from the {day} runoff, held because no candidate won a majority on November 3.", { day: held }), chance ? " " : "", chance ?? ""];

  return h(
    "div",
    {},
    h(
      "p",
      { class: "eyebrow live-eyebrow" },
      h("span", { class: "live-dot", "aria-hidden": "true" }),
      data.status === "complete" ? say("Results##heading: the results of one race") : say("Live results"),
      h("span", { class: "live-asof" }, " · ", stamp(data.generated)),
    ),
    data.fixture ? h("p", { class: "live-fixture" }, say("Simulated night: test data, not real results")) : null,
    delayNote(),
    h("p", { class: "live-race-status" }, status),
    rows.length ? h("div", { class: "live-votes" }, rows) : null,
    lead ? h("p", { class: "live-lead" }, lead) : null,
    rcvNote ? h("p", { class: "live-small" }, rcvNote) : null,
    chance ? h("p", { class: "live-chance" }, chance) : null,
    h("p", { class: "live-small" }, credit(r.called_by === "wikipedia" ? say("this call: Wikipedia's results table") : null), " ", h("a", { href: BOARD }, say("All results →"))),
  );
}

// --- loop --------------------------------------------------------------------

const boxes = [...document.querySelectorAll("[data-live]")];
let shown = "";
let current = null; // {data, N, closed}: what the page shows now
// No live file can exist before the forecast freezes (data-from = the deadline),
// so until then there is nothing to ask for. A local preview always asks.
const FROM = Math.min(...boxes.map((b) => Date.parse(b.dataset.from ?? "")).filter((t) => !Number.isNaN(t)));
const due = () => LOCAL || !Number.isFinite(FROM) || Date.now() >= FROM;

function render(box, data, N) {
  if (box.dataset.live === "board") return renderBoard(box, data, N);
  if (box.dataset.live === "hero") return renderHero(box, data, N);
  if (box.dataset.live === "gauges") return renderGauges(box, data, N);
  let node = null;
  if (box.dataset.live === "race") node = raceBanner(box, data);
  else {
    const chambers = (box.dataset.chambers ?? "").split(",").filter((k) => k in TITLE && data.chambers[k]);
    if (chambers.length) node = data.status === "awaiting" ? awaiting(box, data) : chambersView(box, data, N, chambers);
  }
  if (!node) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  const open = [...box.querySelectorAll("details")].map((d) => d.open);
  box.replaceChildren(node);
  box.querySelectorAll("details").forEach((d, i) => open[i] && d.setAttribute("open", ""));
  box.hidden = false;
}

// An update can change the height of something above what the reader is
// looking at (a board row moving between groups, a line appearing under a
// bar). Note the first marked element still on screen and where it is, and put
// it back there afterwards. Browsers' own scroll anchoring does this only
// sometimes, and not at all in Safari.
function readingPlace() {
  if (window.scrollY < 1) return null;
  for (const el of document.querySelectorAll("[data-anchor]")) {
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.height > 0) return { key: el.dataset.anchor, top: r.top };
  }
  return null;
}
function keepPlace(place) {
  if (!place) return;
  const el = [...document.querySelectorAll("[data-anchor]")].find((x) => x.dataset.anchor === place.key);
  if (!el) return;
  const d = el.getBoundingClientRect().top - place.top;
  if (Math.abs(d) < 1) return;
  const html = document.documentElement, was = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto"; // the page scrolls smoothly; this must not
  window.scrollBy(0, d);
  html.style.scrollBehavior = was;
}

// Things that change with the clock rather than the file.
function paintDelay() {
  const late = stale(current?.data);
  document.querySelectorAll("[data-live-delay]").forEach((el) => {
    el.hidden = !late;
    el.textContent = late ? say("Results feed delayed — last update {time} ET", { time: clock(current.data.generated) }) : "";
  });
}
function paintClock() {
  if (!current) return;
  document.querySelectorAll("[data-live-next]").forEach((el) => el.replaceChildren(nextClosing(current.data) ?? ""));
  const closed = closedCount(current.data);
  if (closed !== current.closed) {
    // A closing time has passed: "Polls close 8 p.m." rows now read "closed at".
    current.closed = closed;
    const place = readingPlace();
    boxes.filter((b) => b.dataset.live === "board" || b.dataset.live === "hero").forEach((b) => render(b, current.data, current.N));
    paintMaps(current.data, current.N);
    keepPlace(place);
  }
}

async function tick() {
  if (document.hidden || !due()) return;
  const data = await latest();
  if (data && data.generated !== shown) {
    const needNames = data.status !== "awaiting" || boxes.some((b) => b.dataset.live === "board" || b.dataset.live === "hero");
    const N = needNames ? await index() : null;
    const place = readingPlace();
    boxes.forEach((b) => render(b, data, N));
    paintMaps(data, N);
    keepPlace(place);
    current = { data, N, closed: closedCount(data) };
    if (!needNames || N) shown = data.generated; // retry next time if the names didn't load
    document.dispatchEvent(new Event("midterms:ages"));
  } else {
    paintClock();
  }
  paintDelay();
}

if (boxes.length) {
  tick();
  setInterval(tick, EVERY);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}
