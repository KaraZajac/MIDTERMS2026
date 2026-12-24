// /results/: how the forecast is doing on the races called so far (Kara's ask on
// Nov 4, through MIDTERMS2026). Everything comes from live.json: each race's
// status, upset flag and p_pre (the D-side's chance before results), and
// chambers.*.upsets (race ids, biggest upset first). Calls aren't results; the
// scorecard grades the forecast once they're in.
import { url } from "./words.js";
import { say } from "./say.js";
import { pct, sayNodes } from "./words.js";
import { h, raceLink, sideLabel, allCalled } from "./live-util.js";

const COMPETITIVE = 0.75; // "competitive": the favorite had under 75% before results
const SHOW = 5; // upsets listed by name; the rest are counted

export function checkBlock() {
  return h(
    "section",
    { class: "hero-check", "data-check": true, hidden: true },
    h("h3", {}, say("Forecast check")),
    h("div", { class: "hero-check-lines", "data-check-lines": true }),
    h("p", { class: "live-small", "data-check-note": true }),
  );
}

/** The winner's chance before results: p_pre for the D-side, 1 − p_pre for the R-side. */
function winnerPre(r) {
  if (!r || typeof r.p_pre !== "number") return null;
  return r.winner === "D" ? r.p_pre : r.winner === "R" ? 1 - r.p_pre : null;
}

export function paintCheck(box, data, N) {
  const called = Object.entries(data.races ?? {}).filter(([, r]) => r && typeof r === "object" && r.status === "called");
  box.hidden = called.length === 0;
  if (!called.length) return;
  const upsets = called.filter(([, r]) => r.upset === true).length;
  const comp = called.filter(([, r]) => typeof r.p_pre === "number" && Math.max(r.p_pre, 1 - r.p_pre) < COMPETITIVE);
  const compWon = comp.filter(([, r]) => r.upset !== true).length;
  const over = allCalled(data);
  const score = h("strong", {}, say("{won} of {n}##races", { won: called.length - upsets, n: called.length }));
  const one = called.length === 1;
  const lines = [
    h("p", {}, over
      ? sayNodes((v) => say(one ? "The forecast's favorite won {score} race called." : "The forecast's favorite won {score} races called.", v), { score })
      : sayNodes((v) => say(one ? "The forecast's favorite has won {score} race called so far." : "The forecast's favorite has won {score} races called so far.", v), { score })),
  ];
  if (comp.length) {
    const v = { n: comp.length, won: compWon };
    lines.push(h("p", {}, say(comp.length === 1 ? "In the {n} competitive race called (the favorite under 75%), the favorite won {won}." : "In the {n} competitive races called (the favorite under 75%), the favorite won {won}.", v)));
  }
  // Each chamber lists its upsets biggest first; across chambers, order by the
  // winner's chance before results, smallest first.
  const ids = [...new Set(Object.values(data.chambers ?? {}).flatMap((c) => (Array.isArray(c?.upsets) ? c.upsets : [])))].filter(
    (id) => typeof id === "string" && winnerPre(data.races?.[id]) != null,
  );
  ids.sort((a, b) => winnerPre(data.races[a]) - winnerPre(data.races[b]));
  if (ids.length) {
    const items = ids.slice(0, SHOW).flatMap((id, i) => {
      const r = data.races[id], dem = r.winner === "D";
      const v = { race: raceLink(N, id, id.startsWith("house:") ? 1 : 0), winner: sideLabel(N, id, r.winner), chance: pct(winnerPre(r)) };
      return [
        i ? "; " : "",
        dem ? sayNodes((x) => say("{race} ({winner} won; the forecast gave the D-side {chance})##one of a list of upsets: TN-04 (D won; the forecast gave the D-side 3%)", x), v)
          : sayNodes((x) => say("{race} ({winner} won; the forecast gave the R-side {chance})##one of a list of upsets: OH-09 (R won; the forecast gave the R-side 31%)", x), v),
      ];
    });
    lines.push(h("p", {}, h("strong", {}, say("Upsets:##before a list of races"), " "), ...items, ids.length > SHOW ? ["; ", say("and {n} more##races, at the end of a list", { n: ids.length - SHOW })] : "", "."));
  }
  box.querySelector("[data-check-lines]").replaceChildren(...lines);
  const scorecard = h("a", { href: url("/scorecard/") }, say("scorecard##a link inside a sentence: The scorecard grades the forecast"));
  box.querySelector("[data-check-note]").replaceChildren(
    ...sayNodes((v) => (over ? say("The {scorecard} grades the forecast against the final results.", v) : say("Calls aren't final results; the {scorecard} grades the forecast once results are in.", v)), { scorecard }),
  );
}
