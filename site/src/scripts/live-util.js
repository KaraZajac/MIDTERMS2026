// Shared by the election-night scripts: live.js (the loop, chambers, ticker,
// race banners), live-board.js (/results/) and live-maps.js (the maps).
//
// Everything in live.json is third-party text. It only ever enters the page as
// text nodes or setAttribute values, never as HTML, and links are built from
// race ids that match ID, never from URLs in the data.
//
// Every sentence goes through say() (say.js), whole, so that the site's other
// languages can have their own.
import { bucket, ordinal, PARTY_SHORT, STATES } from "../lib/format.js";
import { locale, num, say } from "./say.js";
import { decimal, margin, pct1, percent, sayNodes, url } from "./words.js";

export const ID = /^(house|senate|governor):[A-Za-z0-9-]+$/;
/** The chambers as headings, and what one race is a race for. */
export const CHAMBER = { house: say("House##the House of Representatives"), senate: say("Senate##the U.S. Senate"), governor: say("Governors##heading: the races for governor") };
export const OFFICE = { ...CHAMBER, governor: say("Governor##label beside one race: it is for governor") };
export const TITLE = { ...CHAMBER, governor: say("Governorships") };
export const CIVICAPI = "https://civicapi.org";
export const BOARD = url("/results/");
const IND = say("Ind.##short for Independent, as in King (Ind.)");
const SHORT = { ...PARTY_SHORT, IND, I: IND, L: say("Lib.##short for Libertarian, as in Oliver (Lib.)"), G: say("Grn.##short for Green Party, as in Stein (Grn.)") };
const ABBR = { D: say("Dem.##short for Democrats, as in Dem. gain from Rep."), R: say("Rep.##short for Republicans, as in Rep. gain from Dem."), IND, I: IND };
/** Words that stand in more than one place. */
export const COUNTING = say("Counting##a race's status: its votes are being counted");
export const RUNOFF = say("Headed to a runoff");
export const TIED = say("Tied##two candidates have the same number of votes");
export const UPSET = say("Upset##tag on a race the forecast's favorite lost");
export const SAME_PARTY = say("same-party race##both candidates are of one party");
export const DISPUTED = say("Disputed##tag on a race two sources call differently");
export const DISPUTE = say("civicAPI and Wikipedia call this race differently, so it isn't treated as called.");
/** A side whose candidate has no name here. */
export const SIDE = { D: say("D-side##the Democrats' side of a race, in place of a name"), R: say("R-side##the Republicans' side of a race, in place of a name") };

// h("p", {class: "x"}, "text", child, [more]): attribute values are mine or
// numbers; children that are not nodes become text nodes.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v != null && v !== false) el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const k of kids.flat(Infinity)) {
    if (k != null && k !== false && k !== "") el.append(k instanceof Node ? k : String(k));
  }
  return el;
}

// The server's clock: the reader's, corrected by the Date header of the last
// live fetch, so "polls close in 10 min" and "feed delayed" don't depend on a
// reader's wrong clock.
let skew = 0;
export const setSkew = (ms) => {
  if (Number.isFinite(ms)) skew = ms;
};
export const now = () => Date.now() + skew;

const ET = "America/New_York";
const HM = { hour: "numeric", minute: "2-digit", timeZone: ET }, MD = { month: "short", day: "numeric", timeZone: ET };
/** "9:41 p.m." */
export function clock(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(locale, HM).replace("AM", "a.m.").replace("PM", "p.m.");
}
/** "Nov 3", the Eastern date */
export function day(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, MD);
}
/** "Nov 4, 2:35 a.m.": a call's time. Calls ran from Nov 3 to Dec 12, so the date always shows. */
export function dayClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return locale === "en-US" ? `${day(iso)}, ${clock(iso)}` : d.toLocaleString(locale, { ...MD, ...HM });
}
/** Poll-closing times as people say them: "6 p.m.", "7:30 p.m.", "midnight", "1 a.m."
 *  Other languages write them as any other time. */
export function closeClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (locale !== "en-US") return clock(iso);
  const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ET }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
  const hh = get("hour"), mm = get("minute"), am = /a/i.test(get("dayPeriod"));
  if (hh === "12" && mm === "00") return am ? "midnight" : "noon";
  return `${hh}${mm === "00" ? "" : `:${mm}`} ${am ? "a.m." : "p.m."}`;
}
export const et = (when) => say("{when} ET##a time, with the date or without, U.S. Eastern", { when });
/** "7–8 p.m.", "11 p.m.–midnight" */
function closeRange(a, b) {
  const x = closeClock(a), y = closeClock(b);
  const m = /^(.*) (a\.m\.|p\.m\.)$/.exec(x);
  return m && y.endsWith(` ${m[2]}`) ? `${m[1]}–${y}` : `${x}–${y}`;
}
export const calledOn = (iso) => say("called {when} ET##when a race was called", { when: dayClock(iso) });
// Base.astro turns <time data-ago> into "2 min ago (Nov 3, 9:31 p.m. ET)" and keeps it current.
export const stamp = (iso) => h("time", { datetime: iso, "data-ago": true }, et(dayClock(iso)));

export const n = (x) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
/** Every contested race is called: nothing waiting, counting or headed to a
 *  runoff. From then on the pages speak in the past tense (Kara's ask, Dec 21).
 *  Not `status`, which was "complete" while two runoffs were still to come. */
export const allCalled = (data) => {
  const c = data?.counts;
  return n(c?.called) > 0 && !n(c.awaiting) && !n(c.counting) && !n(c.runoff);
};
export const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + n(b), 0);
/** A count, for say(): the number itself, so that it can decide a word's form. */
export const int = (x) => Math.round(n(x));
export const fmtInt = (x) => num(int(x));
export function reporting(x) {
  if (typeof x !== "number") return null;
  return percent(x >= 100 ? "100%" : x > 99 ? ">99%" : x > 0 && x < 1 ? "<1%" : `${Math.round(x)}%`);
}
/** Votes are in but the percent is 0 or missing: civicAPI's percent often stays
 *  at 0 until precincts finish, and "0%" next to thousands of votes reads as an
 *  error (MIDTERMS2026, Nov 4). */
export function earlyReturns(r) {
  const x = r?.pct_reporting;
  const v = r?.votes && typeof r.votes === "object" ? r.votes : null;
  return (v ? n(v.D) + n(v.R) + n(v.other) > 0 : false) && (typeof x !== "number" || x === 0);
}
/** "45% reporting", or "early returns". Null when there's nothing to say. */
export function reportingText(r) {
  if (earlyReturns(r)) return say("early returns##the first votes counted, before it is known how much of the vote they are");
  const share = reporting(r?.pct_reporting);
  return share ? say("{share} reporting##how much of the vote is counted: 45% reporting", { share }) : null;
}
export const tag = (text, cls = "") => h("span", { class: `live-tag ${cls}`.trim() }, text);
/** Where the results come from, a sentence; `note` adds a clause to it. */
export function credit(note) {
  const source = h("a", { href: CIVICAPI }, "civicAPI");
  return note
    ? sayNodes((v) => say("Results and race calls: {source} (civicapi.org); {note}.", v), { source, note })
    : sayNodes((v) => say("Results and race calls: {source} (civicapi.org).", v), { source });
}
/** The one line that sets expectations wherever calls are listed. */
export const EXPECT = say("Calls come from civicAPI's decision desk, checked against Wikipedia (which follows AP and the networks). A call here can come before or after the one on TV.");
export const expectations = () => h("p", { class: "live-small live-expect" }, EXPECT);

/** live.json brings a few sentences of its own, in English (livefeed.py). English
 *  pages show them as they come. The other languages have theirs for the ones
 *  known here, and show any other as it is. */
const FILE_SENTENCES = [
  [
    /^The frozen forecast of record, updated only for the races called: .* are not used\.$/,
    say("The frozen forecast of record, updated only for the races called: each call shifts the errors races share (national, regional, state), and the races not yet called follow. Partial vote counts are not used."),
  ],
  [
    /^The frozen forecast of record, updated only for the races called so far: .* are not used\.$/,
    say("The frozen forecast of record, updated only for the races called so far: each call shifts the errors races share (national, regional, state), and the races still out follow. Partial vote counts are not used."),
  ],
  [/^counts from secretaries of state; calls by civicAPI's decision desk$/i, say("counts from secretaries of state; calls by civicAPI's decision desk")],
  [
    /^counts from secretaries of state; calls by civicAPI's decision desk; TN-01's count corrected for one county .* swapped$/i,
    say("counts from secretaries of state; calls by civicAPI's decision desk; TN-01's count corrected for one county where civicAPI has the two candidates swapped"),
  ],
  [
    /^A seat changes hands when its winner's party differs .* by incumbent\.$/,
    say("A seat changes hands when its winner's party differs from the party holding it now: House seats by district number (the Clerk of the House's member list; a vacant seat counts for its last member's party), Senate seats and governorships by incumbent."),
  ],
  [/^latest closing time in each state and time zone; .* may close earlier$/, say("latest closing time in each state and time zone; individual polling places may close earlier")],
];
export const fileText = (text) => (locale === "en-US" ? text : (FILE_SENTENCES.find(([is]) => is.test(text))?.[1] ?? text));
/** "Times from 270toWin: latest closing time in each state…", or "". */
export function closingSource(src) {
  if (typeof src?.name !== "string") return "";
  return typeof src.note === "string" ? say("Times from {source}: {note}.", { source: src.name, note: fileText(src.note) }) : say("Times from {source}.", { source: src.name });
}
/** "The forecast of record… Chances use the frozen Deluxe forecast. Results and race calls…" */
export function sources(data) {
  const f = data.forecast ?? {};
  const version = f.version === "deluxe" || !f.version ? "Deluxe" : String(f.version);
  return [
    typeof data.method === "string" ? `${fileText(data.method)} ` : "",
    f.of_record === false ? say("Chances use the latest {version} forecast.", { version }) : say("Chances use the frozen {version} forecast.", { version }),
    " ",
    credit(typeof data.source?.note === "string" && data.source.note ? fileText(data.source.note) : null),
    Object.values(data.races ?? {}).some((r) => r && r.called_by === "wikipedia") ? [" ", say("Calls marked “per Wikipedia” come from Wikipedia's results tables.")] : "",
  ];
}
/** "448 of 489 contested races called, 5 counting, 2 headed to runoffs. Updated 2 min ago."
 *  `first` wraps the first count (in bold on /results/). */
export function tally(data, first = (text) => text) {
  const c = data.counts ?? {};
  const counts = [
    first(say("{called} of {n} contested races called", { called: int(c.called), n: contested(c) })),
    n(c.counting) ? [", ", say("{n} counting##races whose votes are being counted, after a comma", { n: int(c.counting) })] : "",
    n(c.runoff) ? [", ", say("{n} headed to runoffs##races, after a comma", { n: int(c.runoff) })] : "",
  ];
  return sayNodes((v) => say("{counts}. Updated {when}.##counts: 448 of 489 contested races called, 5 counting", v), { counts, when: stamp(data.generated) });
}
export const contested = (c) => int(n(c.awaiting) + n(c.counting) + n(c.called) + n(c.runoff));
/** What the forecast said, from a chamber's `pre.p_control`. */
export const beforeResults = (p) => say("Before results: Democrats {dem}, Republicans {rep}.", { dem: pct1(p.D), rep: pct1(p.R) });
export const democratsHad = (p) => say("Before results, Democrats had {chance}.", { chance: pct1(p.D) });
/** A sentence with the model's median in bold, then its range. */
export const medianLine = (sentence, key, seats) => [
  sayNodes(sentence, { seats: h("strong", {}, key === "governor" ? say("{n} governorships", { n: seats.p50 }) : say("{n} seats", { n: seats.p50 })) }),
  " · ",
  say("80% range {low}–{high}##of seats", { low: seats.p10, high: seats.p90 }),
];

// --- names and links ---------------------------------------------------------

// N is /race-index.json: race id -> [title, short, D-side surname, party, R-side surname, party]
/** A race's title ("Pennsylvania's 7th District", "Ohio Senate (special)") or,
 *  with `which` 1, its short name ("PA-07", "Ohio (special)"). They read as in the
 *  index (lib/model.js raceTitle, raceShort), which is in English for every
 *  language, so they are put together here. A race not in the index is its code. */
export function raceName(N, id, which = 0) {
  const row = N?.[id], code = id.split(":")[1];
  if (!row) return code;
  const [, st, part] = /^([A-Z]{2})(?:-(\w+))?$/.exec(code) ?? [], state = STATES[st];
  if (!state) return row[which] ?? code;
  if (id.startsWith("house:")) {
    if (which) return code;
    if (part === "AL") return say("{state} at-large district", { state });
    const k = Number(part);
    return say("{state}'s {nth} District##of the House; nth is 7th in English, a plain 7 in other languages", { state, n: k, nth: locale === "en-US" ? ordinal(k) : String(k) });
  }
  if (which) return part ? say("{state} (special)##a special election", { state }) : state;
  if (id.startsWith("governor:")) return say("{state} governor##a race: the election for governor of the state", { state });
  return part ? say("{state} Senate (special)##a race: the special election for the state's seat in the U.S. Senate", { state }) : say("{state} Senate##a race: the election for the state's seat in the U.S. Senate", { state });
}
export function raceLink(N, id, which = 0) {
  const label = raceName(N, id, which);
  return N?.[id] && ID.test(id) ? h("a", { href: url(`/${id.replace(":", "/").toLowerCase()}/`) }, label) : label;
}
export const short = (p) => SHORT[p] ?? p;
/** The same for a tag the page already has: LiveRace.astro writes PARTY_SHORT's words. */
export const shortTag = (t) => short(Object.keys(PARTY_SHORT).find((p) => PARTY_SHORT[p] === t) ?? t);
/** "Brown (D)" for a side, or null when the index has no candidate. */
export function sideName(N, id, side) {
  const row = N?.[id];
  if (side === "D" && row?.[2]) return `${row[2]} (${short(row[3])})`;
  if (side === "R" && row?.[4]) return `${row[4]} (${short(row[5])})`;
  return null;
}
/** "Steve Scalise (R)": a winner outside our sides, from winner_name and party. */
export function otherName(r) {
  if (!r?.winner_name) return null;
  const nm = String(r.winner_name);
  return typeof r.party === "string" && r.party ? `${nm} (${short(r.party)})` : nm;
}
export function winnerName(N, id, side, race) {
  const s = side === "D" || side === "R" ? sideName(N, id, side) : null;
  return s ?? otherName(race) ?? say("A candidate##stands in for a name we don't have: A candidate wins");
}
// First rounds (docs/site-data.md, "First rounds"): Louisiana's House races
// put every candidate on one ballot, so our D-side and R-side needn't be the
// leaders. Those races carry `top_two` and no margin; name them from it.
/** A first round's two leading candidates, most votes first: null when the race
 *  isn't a first round, [] or one entry when the list is unusable. */
export function topTwo(r) {
  if (!Array.isArray(r?.top_two)) return null;
  return r.top_two.filter((c) => c && typeof c === "object" && typeof c.name === "string" && c.name.trim()).slice(0, 2);
}
/** "Gabe Firment (R)" */
export const candName = (c) => (typeof c.party === "string" && c.party ? `${c.name.trim()} (${short(c.party)})` : c.name.trim());
/** "Moore (D) vs. Firment (R)" from a usable top_two, "" from an unusable one. */
export const pairText = (t2) => (t2?.length === 2 ? versus(t2.map(candName)) : "");
/** The names of a race's two sides, or the one it has. */
export const versus = ([a, b]) => (b ? say("{a} vs. {b}", { a, b }) : (a ?? ""));
/** What a race's count says of one candidate, by name. */
export const wins = (who) => say("{who} wins", { who });
export const leads = (who) => say("{who} leads", { who });
export const uncontested = (who) => say("{who}, uncontested", { who });
/** The winner's chance before results; `who` may be missing. */
export const forecastGave = (who, chance) => (who ? say("The forecast gave {who} {chance}.", { who, chance }) : say("The forecast gave the winner {chance}.", { chance }));

/** An uncontested race (its party settled before Election Day) with a count
 *  between two candidates, which live.json gives a top_two too: California's
 *  same-party races, where our named candidate can lose (CA-34, Nov 4).
 *  winner "other" is a call for someone else; winner "D"/"R" means ours was
 *  called or leads, so whether ours leads is read off the count: top_two's
 *  leader has exactly our side's votes. `who(side)` names "D", "R" or "other".
 *  These races never get a call, so once every other race has one (`over`) the
 *  leader of the finished count "wins": all 12 match Wikipedia's results (Dec 21).
 *  {text: "Eric Jones (D) leads", party: whose colour, same: one party's two
 *  candidates, at: called_at when it says "wins"}, or null. */
export function settled(r, who, over = false) {
  const t2 = topTwo(r);
  if (r?.status !== "uncontested" || t2?.length !== 2) return null;
  const same = typeof t2[0].party === "string" && t2[0].party !== "" && t2[0].party === t2[1].party;
  const at = iso(r.called_at) ? r.called_at : null;
  const mine = typeof r.party === "string" && r.party ? r.party : null;
  const a = n(t2[0].votes), b = n(t2[1].votes);
  if (r.winner === "other") return { text: wins(who("other")), party: mine, same, at };
  if (a === b) return { text: TIED, party: mine, same, at: null };
  const ours = r.winner === "D" || r.winner === "R" ? n(r.votes?.[r.winner]) : 0;
  if (ours > 0 && a === ours) return { text: at || over ? wins(who(r.winner)) : leads(who(r.winner)), party: mine, same, at };
  return { text: over ? wins(candName(t2[0])) : leads(candName(t2[0])), party: t2[0].party || mine, same, at: null };
}

// --- leads in votes -------------------------------------------------------------

// A lead as a number of votes, next to the margin in points (a visitor's ask,
// through Kara and MIDTERMS2026, Nov 5: "my brain would love a lead count").
// The same rule as the margin: no margin in the file, no lead, since the
// pipeline leaves the margin out where it would mislead (a first round, or a
// side it couldn't find in the count). It is our D-side's votes minus our
// R-side's, so it is the lead over the other side's nominee, whoever else runs.
const isCount = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;
/** {side: "D", "R" or null for a tie, by: votes} from votes.D − votes.R, or null. */
export function voteLead(r) {
  if (typeof r?.margin !== "number" || !Number.isFinite(r.margin)) return null;
  const v = r.votes;
  if (!v || typeof v !== "object" || !isCount(v.D) || !isCount(v.R) || v.D + v.R <= 0) return null;
  const d = Math.round(v.D - v.R);
  // The margin is rounded to 0.1 points, so a 99-vote lead in 278,000 reads 0.0
  // (NC-05, Nov 5): there the count names the leader. Otherwise the two agree,
  // and if they ever don't, neither is shown as a count.
  if ((r.margin > 0 && d <= 0) || (r.margin < 0 && d >= 0)) return null;
  return { side: d > 0 ? "D" : d < 0 ? "R" : null, by: Math.abs(d) };
}
/** The lead within a top_two (a first round, or an uncontested seat with a
 *  count): {first, second, by}, or null. */
export function pairLead(r) {
  const t2 = topTwo(r);
  if (t2?.length !== 2 || !isCount(t2[0].votes) || !isCount(t2[1].votes)) return null;
  const by = Math.round(t2[0].votes - t2[1].votes);
  return by >= 0 ? { first: t2[0], second: t2[1], by } : null;
}
/** Whether a top_two's leader is the race's winner: by name when someone other
 *  than our two sides won, else by our side's votes. */
export const firstWon = (r, pl) =>
  r?.winner === "other"
    ? typeof r.winner_name === "string" && r.winner_name.trim() === pl.first.name.trim()
    : (r?.winner === "D" || r?.winner === "R") && n(r.votes?.[r.winner]) === n(pl.first.votes);
/** "December 12" or "Dec 12" when a called race's count is a runoff's, not Nov 3's
 *  (live.json's optional `runoff`, a date: LA-05 and LA-06), else null. */
export function runoffDay(r, month = "short") {
  if (r?.status !== "called" || typeof r.runoff !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.runoff)) return null;
  const d = new Date(`${r.runoff}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(locale, { month, day: "numeric", timeZone: "UTC" });
}
/** Alaska's and Maine's ranked-choice races report first choices: the race
 *  index's seventh field, from races.json `rules` (as RaceList.astro reads it). */
export const ranked = (N, id) => N?.[id]?.[6] === 1;
/** "1,795 votes", "1 vote", "554 first-choice votes" */
export function votesText(x, rcv = false) {
  const k = int(x);
  return rcv ? say(k === 1 ? "{n} first-choice vote" : "{n} first-choice votes", { n: k }) : say(k === 1 ? "{n} vote" : "{n} votes", { n: k });
}
/** The two-party margin, "D+0.2", but "D+<0.1" rather than "Even" when the
 *  count has a leader the rounding hides. */
export function marginText(m, lead, dLabel = "D", rLabel = "R") {
  if (lead?.side && Math.abs(m) < 0.05) return decimal(`${lead.side === "D" ? dLabel : rLabel}+<0.1`);
  return margin(m, dLabel, rLabel);
}

/** Label for the side that leads a margin: "D", "R", or a surname for independents. */
export function sideLabel(N, id, side) {
  const row = N?.[id];
  const party = side === "D" ? row?.[3] : row?.[5];
  if (party === "D" || party === "R") return party;
  return (side === "D" ? row?.[2] : row?.[4]) || (side === "D" ? "D" : "R");
}

// --- parties and seats changing hands ------------------------------------------

/** The winner's party: the file's `party`, else the nominee's from the index. */
export function winnerParty(r, N, id) {
  if (typeof r?.party === "string" && r.party) return r.party;
  const row = N?.[id];
  if (r?.winner === "D") return row?.[3] ?? "D";
  if (r?.winner === "R") return row?.[5] ?? "R";
  return null;
}
/** Colour key for a party: d, r, or i (independents and everyone else). */
export const partyKey = (p) => (p === "D" ? "d" : p === "R" ? "r" : "i");
export const abbr = (p) => ABBR[p] ?? short(p) ?? "";
/** "Dem. gain from Rep." */
export function gainText(party, held) {
  if (!party) return say("Changed hands");
  return held && held !== party ? say("{party} gain from {held}", { party: abbr(party), held: abbr(held) }) : say("{party} gain", { party: abbr(party) });
}
export const decided = (r) => r?.status === "called" || r?.status === "uncontested";

// --- poll closings -------------------------------------------------------------

export const stateOf = (id) => /^[a-z]+:([A-Za-z]{2})/.exec(id)?.[1].toUpperCase() ?? null;
const iso = (x) => typeof x === "string" && !Number.isNaN(Date.parse(x));

/** A race's polling window: its own (FL-01, FL-02), else its state's. */
export function windowOf(data, id) {
  const pc = data?.polls_close;
  if (!pc || typeof pc !== "object") return null;
  const own = pc.races?.[id];
  const st = pc.states?.[stateOf(id)];
  const w = own && iso(own.first) ? own : st && iso(st.first) ? st : null;
  if (!w) return null;
  const last = iso(w.last) ? w.last : w.first;
  return { first: w.first, last, note: w === st && last !== w.first && typeof st.note === "string" ? st.note : null };
}

/** The not-yet line: "Polls close 8 p.m. ET", then "Polls closed at 8 p.m. ET · no votes counted yet". */
export function closingText(w, t = now()) {
  if (!w) return say("No votes counted yet");
  const f = Date.parse(w.first), l = Date.parse(w.last);
  if (t < f) {
    return w.first === w.last
      ? say("Polls close at {time} ET", { time: closeClock(w.first) })
      : say("Polls close {times} ET##times is a span: 7–8 p.m.", { times: closeRange(w.first, w.last) });
  }
  if (t < l) return say("Polls closed at {time} ET in part of the state; the rest close at {last} ET", { time: closeClock(w.first), last: closeClock(w.last) });
  return say("Polls closed at {time} ET · no votes counted yet", { time: closeClock(w.last) });
}

/** "Alabama, Florida and Ohio": like British English, no comma before the "and". */
const list = (a) => new Intl.ListFormat(locale === "en-US" ? "en-GB" : locale).format(a);
const names = (codes) => codes.map((c) => STATES[c] ?? c).sort((a, b) => a.localeCompare(b));

/** The night's closings: [{t, text}] in time order. A state split across time
 *  zones appears twice: "parts of Florida", then "the rest of Florida". */
export function schedule(data) {
  const st = data?.polls_close?.states;
  if (!st || typeof st !== "object") return [];
  const at = new Map();
  const slot = (t) => {
    if (!at.has(t)) at.set(t, { t, all: [], part: [], rest: [] });
    return at.get(t);
  };
  for (const [code, w] of Object.entries(st)) {
    if (!/^[A-Z]{2}$/.test(code) || !w || !iso(w.first)) continue;
    const last = iso(w.last) ? w.last : w.first;
    if (Date.parse(last) === Date.parse(w.first)) slot(w.first).all.push(code);
    else {
      slot(w.first).part.push(code);
      slot(last).rest.push(code);
    }
  }
  return [...at.values()]
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t))
    .map((s) => ({
      t: s.t,
      text: [
        s.all.length ? list(names(s.all)) : "",
        s.part.length ? say("parts of {states}", { states: list(names(s.part)) }) : "",
        s.rest.length ? say("the rest of {states}", { states: list(names(s.rest)) }) : "",
      ]
        .filter(Boolean)
        .join("; ")
        .replace(/^./, (c) => c.toUpperCase()),
    }));
}

function until(ms) {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return say("in {n} min", { n: m });
  const hr = Math.floor(m / 60), r = m % 60;
  return r ? say("in {hours} hr {minutes} min", { hours: hr, minutes: r }) : say("in {n} hr", { n: hr });
}
/** "Next poll closing: 8 p.m. ET, in 25 min · Alabama, ..." or null once every poll has closed. */
export function nextClosing(data) {
  const t = now();
  const next = schedule(data).find((s) => Date.parse(s.t) > t);
  if (!next) return null;
  const left = Date.parse(next.t) - t;
  return h(
    "p",
    { class: "live-next" },
    h("span", { class: "live-next-k" }, say("Next poll closing")),
    h("strong", {}, et(closeClock(next.t))),
    left < 3 * 3600000 ? h("span", { class: "live-next-in" }, until(left)) : null,
    h("span", { class: "live-next-st" }, next.text),
  );
}
/** How many closing times have passed: when it changes, "not yet" rows need redrawing. */
export const closedCount = (data) => schedule(data).filter((s) => Date.parse(s.t) <= now()).length;

// --- a stalled feed --------------------------------------------------------------

// How old the newest copy may get before the page says "Results feed delayed",
// in minutes, by when the server's job runs: every 5 minutes until Nov 3 22:30Z,
// every minute through Nov 5, then every 5 minutes again from Nov 6 through
// Nov 10 while late ballots are counted (15 minutes: three missed runs). The job
// ended with Nov 10. After that the only copy is the repository's, refreshed a
// few times a day until the count was final on Dec 21, and the page's updated
// time says enough, so the warning stays off (MIDTERMS2026, Nov 4).
const LIMITS = [
  [Date.parse("2026-11-03T22:30:00Z"), 12],
  [Date.parse("2026-11-06T00:00:00Z"), 5],
  [Date.parse("2026-11-11T00:00:00Z"), 15],
];
/** True when the newest copy is older than the job's cadence allows. */
export function stale(data) {
  if (!data || data.status === "complete" || !iso(data.generated)) return false;
  const t = now();
  const step = LIMITS.find(([until]) => t < until);
  return step ? t - Date.parse(data.generated) > step[1] * 60000 : false;
}

// --- what each chamber still needs, and what changed hands ----------------------

/** "For a majority: Democrats need 71 more, Republicans 40." from the seats won or held so far. */
export function majorityLine(key, c) {
  const b = c.bloc;
  if (!b || typeof b !== "object" || !n(c.majority)) return null;
  // The Senate: 51 for Democrats; 50 for Republicans, with Vance's tie-breaking vote.
  const senate = key === "senate", governor = key === "governor";
  const need = { D: n(c.majority), R: senate ? n(c.majority) - 1 : n(c.majority) };
  const left = (p) => Math.max(0, need[p] - n(b[p]));
  const line = (...kids) => h("p", { class: "live-need" }, ...kids);
  if (!left("D")) {
    if (senate) return line(say("Democrats have reached 51 seats: control."));
    return line(say(governor ? "Democrats have reached {n} governorships, a majority." : "Democrats have reached {n} seats, a majority.", { n: need.D }));
  }
  if (!left("R")) {
    if (senate) return line(say("Republicans have reached 50 seats: control, with Vice President Vance's tie-breaking vote."));
    return line(say(governor ? "Republicans have reached {n} governorships, a majority." : "Republicans have reached {n} seats, a majority.", { n: need.R }));
  }
  const more = (p) => h("strong", {}, say("{n} more##seats or governorships a party still needs", { n: left(p) }));
  const v = { dem: more("D"), rep: more("R") };
  return line(
    senate
      ? sayNodes((x) => say("For control: Democrats need {dem} (51), Republicans {rep} (50 + Vance).##dem and rep are numbers of seats: 7 more", x), v)
      : sayNodes((x) => say("For a majority: Democrats need {dem}, Republicans {rep}.##dem and rep are numbers of seats or governorships: 7 more", x), v),
  );
}

/** "Changed hands: Republicans +5, Democrats +2 · net Rep. +3" */
export function changedLine(key, c) {
  const g = c.gains;
  if (!g || typeof g !== "object") return null;
  const gained = Object.entries(g).filter(([, x]) => n(x) > 0).sort((a, b) => n(b[1]) - n(a[1]) || a[0].localeCompare(b[0]));
  const href = `${BOARD}?chamber=${key}&show=flips`;
  if (!gained.length) return n(sum(c.called)) ? h("p", { class: "live-small" }, say("No seats have changed hands yet.")) : null;
  const lost = c.losses && typeof c.losses === "object" ? c.losses : {};
  const net = (p) => n(g[p]) - n(lost[p]);
  const nd = net("D"), nr = net("R");
  const netText = gained.length > 1 ? (nd > 0 ? say("net Dem. +{n}", { n: nd }) : nr > 0 ? say("net Rep. +{n}", { n: nr }) : nd === 0 && nr === 0 ? say("no net change") : "") : "";
  const gain = (p, k) =>
    p === "D" ? say("Democrats +{n}", { n: k })
      : p === "R" ? say("Republicans +{n}", { n: k })
        : p === "IND" || p === "I" ? say("Independents +{n}", { n: k })
          : `${p} +${num(k)}`;
  return h(
    "p",
    { class: "live-changed" },
    h("span", { class: "live-changed-k" }, say("Changed hands")),
    gained.map(([p, x], i) => [i ? ", " : "", gain(p, int(x))]),
    netText ? ` · ${netText}` : "",
    " ",
    h("a", { href }, say("see them##a link: the seats that changed hands")),
  );
}

// --- the seat bars (live-seats.js) and the board's segment filter -----------------

/** Seat-bar segments, left to right: Democrats' seats won or held (dw); races
 *  not yet called that lean their way, Solid, Likely, Lean (d3, d2, d1); seats
 *  won by independents and others (ow) and races they're favored in (o), in the
 *  middle because the model counts them as uncommitted; toss-ups and runoffs
 *  (tu); then the Republican mirror (r1, r2, r3, rw). */
export const SEGS = ["dw", "d3", "d2", "d1", "ow", "o", "tu", "r1", "r2", "r3", "rw"];
const SEG_LABEL = {
  dw: say("Democrats: won or held"), d3: say("Solid Democratic"), d2: say("Likely Democratic"), d1: say("Lean Democratic"),
  ow: say("Others: won or held"), o: say("Others favored##seats an independent or another candidate outside the two parties is favored to win"),
  r1: say("Lean Republican"), r2: say("Likely Republican"), r3: say("Solid Republican"), rw: say("Republicans: won or held"),
};

/** "Lean Republican", "Toss-up or runoff", "Democrats: won or held" */
export function segLabel(seg, runoffs = 0) {
  if (seg === "tu") return runoffs ? say("Toss-up or runoff") : say("Toss-up");
  return SEG_LABEL[seg] ?? "";
}

const prob = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** Where a race not yet decided sits on the bar. By P(D-side wins) given the
 *  calls so far (or before results, when too few simulations fit the calls),
 *  bucketed with format.js bucket(), the forecast maps' thresholds; the
 *  favored side's party comes from the race index, and anything but D or R is
 *  "o". Runoffs are grey. */
export function segOf(id, r, N, usePre = false) {
  if (r?.status === "runoff") return "tu";
  const p = usePre ? (prob(r?.p_pre) ?? prob(r?.p_live)) : (prob(r?.p_live) ?? prob(r?.p_pre));
  if (p == null) return "tu";
  const fav = p >= 0.5 ? "D" : "R";
  const b = bucket(fav === "D" ? p : 1 - p);
  if (!b) return "tu";
  const party = fav === "D" ? (N?.[id]?.[3] ?? "D") : (N?.[id]?.[5] ?? "R");
  return party === "D" ? `d${b}` : party === "R" ? `r${b}` : "o";
}
/** The won segment a decided race belongs to. */
export function wonSeg(id, r, N) {
  const p = winnerParty(r, N, id);
  return p === "D" ? "dw" : p === "R" ? "rw" : "ow";
}

/** Independents folded into a party's seats: King and Sanders, not up this
 *  year, caucus with Democrats. bloc = not_up + fixed + called, under the caucus rule. */
export function caucusing(c, p) {
  return Math.max(0, n(c?.bloc?.[p]) - n(c?.not_up?.[p]) - n(c?.fixed?.[p]) - n(c?.called?.[p]));
}

/** One chamber's bar: seats per segment and the races behind each. */
export function seatBuckets(key, data, N) {
  const c = data?.chambers?.[key];
  if (!c || typeof c !== "object") return null;
  const usePre = c.live?.reliable === false;
  const count = Object.fromEntries(SEGS.map((s) => [s, 0]));
  const races = Object.fromEntries(SEGS.map((s) => [s, []]));
  const b = c.bloc ?? {};
  count.dw = n(b.D);
  count.rw = n(b.R);
  count.ow = n(b.other);
  let runoffs = 0;
  for (const [id, r] of Object.entries(data.races ?? {})) {
    if (!ID.test(id) || !id.startsWith(`${key}:`) || !r || typeof r !== "object") continue;
    if (decided(r)) {
      races[wonSeg(id, r, N)].push(id);
      continue;
    }
    const s = segOf(id, r, N, usePre);
    count[s] += 1;
    races[s].push(id);
    if (r.status === "runoff") runoffs += 1;
  }
  const filled = SEGS.reduce((a, s) => a + count[s], 0);
  return { key, c, count, races, total: filled || n(c.seats), usePre, runoffs };
}
