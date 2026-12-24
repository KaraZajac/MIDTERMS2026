// What several scripts write alike, in the page's language: percentages,
// margins, the forecast's ratings, and sentences with elements in them. The
// English is lib/format.js's, which the build uses for the pages themselves.
import * as format from "../lib/format.js";
import { here, locale, say } from "./say.js";

/** An address on this site, in the page's language. */
export const url = (path) => here + format.url(path);
/** A data file, which has one address for all languages. */
export const file = format.url;

/** Decimals the way the page's language writes them: "D+51.2" is "D+51,2" in German. */
export const decimal = (text) =>
  text.replace(/\d+\.\d+/g, (x) => Number(x).toLocaleString(locale, { minimumFractionDigits: x.split(".")[1].length, useGrouping: false }));
/** The percent sign the way the page's language sets it: "62 %" in German,
 *  French, Russian and Ukrainian. In Arabic a number with a sign in front gets
 *  a wall around it (two invisible marks), or ">99%" would read "99%<". */
export const percent = (text) => {
  if (/^(?:de|fr|ru|uk)$/.test(locale)) return text.replace(/(\d)%/g, "$1\u00a0%");
  return locale.startsWith("ar") ? text.replace(/[<>]\d[\d.]*%?/g, "\u2066$&\u2069") : text;
};
export const pct = (p, digits) => percent(decimal(format.pct(p, digits)));
export const pct1 = (p) => percent(decimal(format.pct1(p)));
/** "D+3.4", "Kiley+0.2" or "Even" */
export const margin = (m, dLabel, rLabel) => (m != null && Math.abs(m) < 0.05 ? say("Even##a margin: neither side is ahead") : decimal(format.margin(m, dLabel, rLabel)));

/** lib/model.js raceRating(): the words for each colour. */
export const RATINGS = {
  d3: say("Solid D"), d2: say("Likely D"), d1: say("Lean D"), tu: say("Toss-up"), r1: say("Lean R"), r2: say("Likely R"), r3: say("Solid R"),
  i3: say("Solid Ind."), i2: say("Likely Ind."), i1: say("Lean Ind."), na: say("No forecast"),
};

/** A sentence with elements in it, in pieces for h() or append(): its text and
 *  the elements, in the order the sentence has them. The sentence itself stays
 *  in a say(), the one place the other languages' sentences are looked for:
 *  sayNodes((v) => say(sentence, v), { when: stamp(iso) }) */
export function sayNodes(sentence, values) {
  const nodes = [];
  const marked = Object.entries(values).map(([k, v]) => [k, typeof v === "string" || typeof v === "number" ? v : `\0${nodes.push(v) - 1}\0`]);
  return sentence(Object.fromEntries(marked)).split("\0").map((piece, i) => (i % 2 ? nodes[piece] : piece));
}
