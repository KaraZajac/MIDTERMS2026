# Changelog

The forecast of record is the last snapshot in `data/forecast/snapshots/`
generated before polls open (2026-11-03T10:00Z); everything below is the
model and pipeline that produced it. Automated six-hourly refreshes
(`refresh: …` commits) only re-pull data and re-run the model.

## Unreleased — final pre-election forecast

### 2026-12-23 — three more wrong margins, a swapped county, and slips in the text (no model change)
- After Alabama's 5th, every margin on the scorecard was checked against its
  results box on Wikipedia. Three more boxes contradict their own total and
  percentages, and are now read right (`score.TYPOS`):
  - New York's 5th is D+61.7, not D+62.6. One of George Marsh's two party
    lines has 30,197 votes; it should have 31,200.
  - Alabama's 1st is R+17.9, not R+18.1. Both candidates' votes are short.
  - Wisconsin's 7th is R+12.7, not R+12.8. Fred Clark's votes are 497 short.
- Tennessee's 1st read R+31.7 on the results page and is now R+39.2, as on
  the scorecard. civicAPI has Washington County's two candidates swapped.
  `midterms live` swaps them back (`civic.MISCOUNTS`), and the credit line
  says so.
- No winner, grade or score changes.
- Minor parties' names were cut at 12 characters ("LEGAL MARIJU"). The 53
  candidates affected, in 38 races, now have them whole.
- The methods page's table of house effects only ever drew on the first 40
  pollsters in the alphabet. It now has the biggest effects among all 77 with
  five polls or more, as described, under the pollsters' own names.
- When no simulation matches the calls made, the simulator now returns no
  odds. It returned zeros and an undefined median.
- Three corrections in the method document:
  - §8b said the polls' large misses came with Trump on the ballot, 2016
    among them. That year's was −2.6, smaller than 2014's −4.1.
  - §9 said the map from ratings to margins isn't fit here. Its scale is, as
    §5 says.
  - §8 now gives the House backtest's scores for each year.

### 2026-12-23 — one wrong margin on the scorecard (no model change)
- Alabama's 5th read R+9.8 and is now R+6.4. The results box on Wikipedia's
  Alabama page gives Dale Strong 152,386 votes. Its own total and percentages
  need 142,386, which is what the page's summary table and infobox say, and
  civicAPI too.
- The scorer now puts that one figure right (`score.TYPOS`), so grading the
  races again can't bring it back.
- The winner is the same, so no grade or score changes.

### 2026-12-21 — every race settled, and the refresh is off (no model change)
- Every race is decided, so the refresh is stopped (Kara's decision): the
  `refresh` workflow is disabled on GitHub (`gh workflow enable refresh.yml`
  brings it back). The web server's own polling ended on Nov 10, as
  scheduled.
- **Louisiana's runoffs.** LA-05 and LA-06 still read "headed to a runoff"
  nine days after Dec 12. `midterms live` asked civicAPI only for Nov 3's
  races, and a runoff is a race of its own there.
  - A third search now finds them. A runoff with votes replaces its first
    round in live.json, marked by a new optional field, `runoff:
    "2026-12-12"`.
  - Gabe Firment (R) held LA-05, 83,499 to 60,718. Blake Miguez (R) won
    LA-06 from the Democrats, 80,132 to 62,091. The House is D 260, R 175.
  - Neither is our R-side there, so in Louisiana the only Republican in a
    count is no longer taken for ours.
  - Their `called_at` is civicAPI's own call time, from its race history
    (02:51Z and 02:44Z on Dec 13), because the job wasn't asking that night.
- **The scorecard of record is complete.** It had stood at 473 races, with
  15 open, since Dec 12. All 15 were decided, but their own Wikipedia pages
  never close them in a way the scorer reads:
  - no "Republican hold" line in the results box: MI-09, NY-14, PA-15, UT-03;
  - the box under another heading: CA-24, SC-04, VT-AL, WA-03, WA-04, and
    the runoffs of LA-05 and LA-06;
  - a ranked-choice table: AK-AL, ME-02;
  - no results box: MI-02, MN-06.
- Those races now resolve from the results table in Wikipedia's article on
  all the House elections, by the same rules (`racepage.house_table`,
  `score.from_house_article`), so the record still rests on Wikipedia alone.
  Read the same way, the table agrees on the winner of all 387 graded House
  races it could be checked against. Its figures are percentages, so these
  margins are to a tenth of a point.
- 487 of the 489 contested races are graded. CA-24 and CA-41 are decided
  too, but the forecast of record had no rater's rating for either, and the
  board counts only races every contender priced.
- Final scores (Brier, right calls): Classic .0433, 459/487; Deluxe, the
  headline, .0451, 460/487; Lite .0509, 454/487; the raters' consensus
  .0538, 453/487; partisan lean only .0605, 445/487. Head to head, Deluxe
  is ahead of 12 of the 14 other forecasters.
- live.json's `method` sentence no longer says "so far".

### 2026-11-15 — FEC filings kept when Wikipedia renames a nominee (no model change)
- After the deadline the build pulls only Wikipedia and carries the
  committed FEC filings over. It kept a filing only while the nominee's
  name stayed exactly the same, so Wikipedia's edits since Election Day
  dropped 26 of the 871 filings:
  - 7 when a name was respelled (NV-01, NV-02 and NV-04 on Nov 15; MI-08,
    MI-10, MI-12, MN-05);
  - 5 when a page named another candidate for a while (MN-02, MN-04,
    MN-08, and the New Hampshire and Montana Senate races);
  - 14 when Missouri's House page had no names for 15 hours (Nov 6–7).
- A dropped filing never came back, even after the page was put right.
- All 26 are restored from the sealed commit (0ab1b66), the forecast of
  record's data, under today's spelling of each name. 871 of 906 sides
  have a filing again, as at the seal.
- The carry-over (`build.carry_filing`) now never drops a filing. A row
  takes a new name only when the FEC matcher's surname test says it is the
  filing's. Otherwise the row stays as committed, naming whose filing it is.

### 2026-11-15 — the generic-ballot polls moved on Wikipedia (no model change)
- At 18:28Z on Nov 13, Wikipedia merged
  `Template:2026 United States elections/polling` into the article
  `2026 United States elections polling` and deleted the template, after a
  Templates for discussion close.
- The next five refreshes (Nov 13 19:46Z through Nov 15 06:39Z) stopped
  at `midterms build`, so `midterms score` didn't run. The scorecard of
  record stayed at 90 resolved races, and the site export at Nov 13
  06:54Z. live.json still updated.
- The build now reads the article. It has the same 736 polls, with the
  same values in the same order. Each row's `source` now names the article
  (revision 1384702311), and `table` is one lower, because the template's
  last revision had one more table above the poll lists.
- The forecast of record read the template at revision 1383518721. The
  merge moved that revision to the article's history, so
  `?oldid=1383518721` still works. Revision 1384068090 (Nov 6), which the
  builds since then read, was deleted with the template.
- If the page can't be read, or has no polls, the build now keeps the
  committed `data/polls/generic.csv` (`build.generic_ledger`), as it does
  the FEC filings and the VoteHub polls. A page that moves again won't stop
  the scoring.

### 2026-11-05 — Maine's ranked-choice races (no model change)
- The `rules` field in races.json was wrong for Maine. It marked the
  governor's race as ranked-choice and left out ME-01 and ME-02.
- Maine uses ranked choice in general elections for Congress only. Its
  constitution requires a plurality for governor (the state's high court
  said so in 2017, and again in April 2026).
- Now senate:ME, house:ME-01 and house:ME-02 are "Ranked-choice voting",
  and governor:ME has no rule.
- The scorecard of record had the same mistake (`score.needs_majority`).
  It would have left Maine's governor race open until someone had a
  majority. No score changes: the leader there has 54.8% with 92%
  reporting.
- Found while looking into a request, through Kara, to show leads in
  votes. In ranked-choice races the count is first choices, and `rules` is
  how the site can tell which races those are.

### 2026-11-04, evening — uncontested races with a count name their real winner (no model change)
- Races settled by party before Election Day can still have a count.
  These are California's same-party top two, and a candidate against minor
  opposition (MA-01, NJ-08, PA-03). live.json kept them `uncontested` and
  named our candidate even when civicAPI had called the other one: CA-34
  showed Jimmy Gomez, who lost to Angela Gonzales-Torres (both D).
- These races now carry `top_two`, like Louisiana's.
- When civicAPI calls a winner we didn't name, the race is `winner: "other"`
  with `winner_name` and `party`, still `uncontested`, and counted in
  `fixed` by party. Today that's CA-34.
- `top_two` now needs two candidates with votes, so WI-02 (Pocan alone)
  has none.
- Flagged by the site (ASTROPHAGE); the site shows the pair and shares.
- races.json `others` is now everyone in the race table except the
  forecast's two candidates (`site_export.others`).
  - Before, it was the table's own `others`. Wikipedia's results boxes
    reorder after Election Day, so the table's own D-side and others can
    swap.
  - CA-34's page read "Gomez (D) faces Jimmy Gomez (D)": the table's D-side
    had become Gonzales-Torres, and its others had Gomez.
  - CA-34 is the only race affected today.

### 2026-11-04, evening — Louisiana's House races scored by the winner's party (no model change)
- Our D-side and R-side in Louisiana's first round are one candidate of
  each party, so a race won by another candidate went unscored: Scalise
  (LA-01), Higgins (LA-03), Johnson (LA-04), and in time the Dec 12
  runoffs. The model forecasts the eventual party winner there (method §9),
  so these races are now scored by the winner's party (Kara's decision).
  A winner of neither side's party still leaves a race unscored.
  - The scorecard of record (`score.resolve`): the leader of a called
    results box wins with a majority, for the side of their party, named in
    `winner_name`, with no side margin. Wikipedia's Louisiana page has no
    results yet, so nothing changes there until editors add them.
  - The provisional scoreboard: live.json's `winner: "other"` with a
    `party` counts for that party's side. At 20:52Z this adds LA-01, LA-03
    and LA-04 (432 → 435 calls). Deluxe: calls 418/432 → 421/435, Brier
    .0276 → .0274. Raters' consensus: Brier .0338 → .0336.
  - The live results' fallback to Wikipedia's results (`wikipedia_calls`)
    no longer takes every winner who isn't our D-side candidate for the
    R-side. A Democrat winning a Dec 12 runoff would have shown as an R
    win. Such a winner comes through as `other`, with name and party.

### 2026-11-04, evening — Louisiana's first round in the live results (no model change)
- Louisiana's House races were a first round: every candidate on one
  ballot, a majority wins, else the top two meet on Dec 12. Our D-side and
  R-side there are one candidate of each party, often not the leaders, so
  live.json misread the races:
  - It showed LA-01 at D+80 (Jewett vs Arrington, though Scalise won).
  - It counted the seats Scalise, Higgins and Johnson won outright as
    "other", not R (House called: R 140 + other 3).
  - It left LA-05 and LA-06 "counting" at 100%, with the wrong candidate
    leading.
- civicAPI's results now give those races (`house:LA-*`):
  - no side margin;
  - a new `top_two` field (the two leading candidates, with party and
    votes);
  - `runoff` once 99% is counted with no majority;
  - for an outright winner who isn't one of our sides, their `party`.
    That party counts in the chamber tallies and in the conditioned
    forecast (as the side of that party).
- Now:
  - House called: R 143, other 0.
  - LA-05: Moore (D) vs Firment (R). LA-06: Banks (D) vs Miguez (R).
- The majority check for runoffs now uses the leading candidate, never a
  side's lump of votes.
- The data contract (docs/site-data.md) has the details. The site should
  name a runoff's pair from `top_two`, and no longer compute a margin
  that live.json leaves out.
- Scoring is unchanged. The scorecards still leave out a race won by
  someone other than our two candidates, as before.

### 2026-11-04, afternoon — how the other forecasters did (no model change)
- The scorecard now compares the forecast with every forecaster in
  Wikipedia's prediction tables, head to head on the races each one rated:
  Cook, Sabato, Inside Elections, DDHQ, Silver Bulletin, The Economist, RCP,
  Fox News, NBC News, Split Ticket, MS NOW, FiftyPlusOne, CBS News and ABC
  News. Each is scored on its final rating before Election Day, turned into
  a probability by the same map as the raters' consensus, against the
  headline version on the same races, and again on the competitive races
  (any of Cook, Sabato and Inside Elections short of Safe).
- The ratings are pinned in `data/ratings_final.csv`: the 2,684 the
  forecast of record saw, plus 24 final updates dated Nov 2 that Wikipedia
  listed only on Election Day (Sabato's final ratings, four of Cook's). A
  rating dated Election Day, or changed under the same date, is left out.
  `midterms score --freeze-ratings` rebuilds the file from git history.
- On the 420 races called by 14:13 UTC Nov 4, Deluxe's Brier score was
  lower than every forecaster's on its own races except Split Ticket's
  (40 races, 0.0265 to 0.0287) and FiftyPlusOne's (33, 0.0314 to 0.0348);
  Sabato's final ratings came closest of the big four (0.0183 to 0.0174).

### 2026-11-04, morning — the refresh hand-off retries; the county job after Nov 5 (no model change)
- Each refresh run starts the next one through GitHub's API. At 09:42 UTC
  that call failed once (HTTP 500), the chain stopped, and the hourly
  watchdog cron that should have restarted it didn't fire, so the committed
  results and the scorecard stood still until a manual restart at 14:05
  UTC. The web server's live results were unaffected. The hand-off now
  tries six times, a minute apart, and checks before each try that an
  earlier one didn't go through.
- The county job skips its cycle once the live job's file is more than 6
  minutes old, not 3, so it keeps working if the web server's live job
  slows from every minute to every 5 minutes after Nov 5.

### 2026-11-03, night — a provisional scoreboard on the calls (no model change)
- The scorecard of record resolves races from Wikipedia's results boxes,
  which editors fill in after the night, so on election night it had
  graded nothing. `scorecard.json` now also carries `provisional`: every
  contender scored the same way on the races called so far (from the
  newest live.json), labeled as calls, not results, and kept apart from
  the record. At 04:13 UTC, on 253 calls: Deluxe Brier 0.0096 (250/253
  called right), Classic 0.0106, the raters 0.0127, Lite 0.0187, lean only
  0.0264, a coin flip 0.25. The calls so far are mostly safe seats.

### 2026-11-04, after midnight — New York's double count (no model change)
- civicAPI's New York feed lists each race's counties and an "All
  Counties" row of the same votes, and its race totals add both, so every
  New York count was exactly double (NY-16: 187,992 for 93,996; checked on
  NY-12, NY-16, NY-17 and the governor). Shares and margins were right. Its
  county names also carry "(Active Registered Voters: …)".
- The county job leaves the "All Counties" row out, matches the names
  without the suffix, measures coverage against the real total, and marks
  the file `double_counted`. While New York's governor file says so, the web
  server's live job halves every New York race's votes and says so in the
  credit line; if civicAPI fixes its feed, the next county run clears the
  mark and the halving stops by itself.

### 2026-11-03, night — the committed copy never drops calls (no model change)
- When civicAPI doesn't answer the refresh's run, the committed
  `live.json` used to fall back to Wikipedia's settled races alone. Once
  Wikipedia settles a few races, such a copy would be newer than the web
  server's last good one but hold far fewer calls, and the page, which
  shows the newer file, would retract calls civicAPI had made. The
  fallback now applies only while civicAPI hasn't answered at all;
  otherwise the run writes nothing and the last good copy stays.

### 2026-11-03, night — the chances through the night (no model change)
- `live.json` keeps `history`: each chamber's chance of Democratic
  control given the calls, and the number of races called, whenever
  either changed, from the forecast of record on, for a chart of the
  night. Each file carries the previous file's history on; the web
  server's first one started it from the calls still in `events` (back
  to 00:41 UTC). Chances are kept to 4 decimals, as `p_control` is: at 3
  the Senate's forecast (0.7675) read 76.7% on the chart and 76.8% on the
  gauge beside it.

### 2026-11-03, night — county results of the statewide races (no model change)
- `midterms counties` writes each Senate and governor race's results by
  county (civicAPI's `race/{id}`), one file per race, for county maps on
  the race pages. The web server runs it every 5 minutes beside
  `live.json`. It reuses the race ids the live job already has (no extra
  searches), fetches only races with votes, three at a time with one try
  each, and stops a cycle after three failures in a row, so it never adds
  to an outage. Counties that don't add up to the race's total (towns
  without FIPS) give no map. Contract: docs/site-data.md.
- civicAPI sends independent cities, which are county equivalents, without
  a FIPS: Virginia's 38 held a quarter of its Senate votes, so its
  counties fell short of the total and it had no map. They are now found
  by name (Virginia's 38, Baltimore, Carson City; codes checked against
  the site's county shapes), and each file lists the regions it left out.
- civicAPI also sends some counties themselves without FIPS: all 62 of New
  York's (its governor's race had no map) and Minnesota's 'Mcleod',
  'Lac Qui Parle' and 'Lake Of The Woods'. A county without FIPS is now
  found by its name among the site's county shapes (case, spacing, accents
  and Saint/St. aside), never a town or a state, and never a name two
  counties share.
- By 03:05 UTC civicAPI had answered none of the county requests for 30
  minutes, and 41 races with votes (Iowa's Senate race among them) had no
  map. Each cycle now tries the races without a map first, the closest
  races first (by the forecast), and stops after five failures in a row
  instead of three. Empty files from before the city lookup count as no map.
- From 04:14 UTC civicAPI's API failed for everyone (Cloudflare's 502s,
  timeouts), while its home page loaded. The county job now asks nothing
  while the live job's file is more than 3 minutes old, and resumes by
  itself once the live job gets an answer again.

### 2026-11-03, evening — a slow civicAPI answer is waited for (no model change)
- At 22:58 UTC, as the first polls closed, civicAPI left three 25-second
  reads of the governors' search in a row unanswered, and that run of the
  web server's live job failed (`/live.json` went 3 minutes without an
  update before the next runs caught up). Giving up on a slow read only
  asked the same slow search again. Now the first read waits up to 50
  seconds; a second gets what is left of the same 80-second budget, so a
  run still ends well inside the server's 110-second limit.
- Then civicAPI's two searches failed by turns: five of the server's 74
  runs between 23:07 and 00:23 UTC failed, each on one search while the
  other answered, two of them in a row (`/live.json` went 4 minutes
  without an update). The web server now keeps each search's last answer
  beside its `live.json`. When one search still fails after its retries,
  its last answer stands in if it is at most 5 minutes old, and the page
  says so ("governors' results as of 7:19 p.m. ET"; `source.fetched` is
  then that older answer's time). If both searches fail, nothing stands
  in: the run fails and the last good file stays up, as before. The
  committed copy is unchanged.
- From 01:00 UTC civicAPI answered most House-and-Senate searches with a
  502 in a fifth of a second, asking the client to wait 30 seconds or
  more before trying again. Honoring that left a run two or three tries,
  and the search went unanswered for minutes at a time. A 5xx's
  Retry-After is now honored only up to 10 seconds (a 429's still up to
  30), so a run gets about seven tries.
- From 04:30 UTC the governors' search failed alone, run after run, and
  once its kept answer passed 5 minutes every update was lost, fresh
  House and Senate results with it. Governors' results move slowly: their
  last answer may now stand in for 30 minutes (the House and Senate's
  still for 5), and the page still says how old it is.
- Cloudflare's own origin errors in front of civicAPI (520–524) are
  retried like a 502. The log names every search that failed and, for an
  HTTP error, the Retry-After it carried. The page's credit line reads
  "…; counts from secretaries of state; …" (lowercase after the
  semicolon), and a stood-in search's time is written "8:09 p.m. ET", as
  the rest of the site writes times.

### 2026-11-03, morning — civicAPI's searches (no model change)
- From 14:00 UTC civicAPI answered the governors' text search
  (`query=Governor`) with 503 DATABASE_TIMEOUT ("Public database request
  exceeded its time budget"), and every run of the web server's live job
  failed. The governors' search now filters by office
  (`election_type=Statewide&type=Governor`). That returns the same races
  (all 506 still map) and doesn't time out.
- A failed civicAPI read (429, 5xx, a network error or a timeout) used to
  get two quick tries. Now it is tried again after 2, 4, 8, then every 10
  seconds, or the server's Retry-After, while the fetch's 80-second budget
  lasts. That is inside the web server's 110-second limit on the job.
  Downloads now say why they failed (`fetch.DownloadFailed`: the HTTP
  status and Retry-After). A reset connection or a cut-off gzip body
  counts as a network error to retry, not a crash.

### 2026-11-03, after the seal — reused inputs keep their provenance (no model change)
- After the deadline the refresh pulls only Wikipedia (for the results),
  so every build reuses the committed VoteHub polls and FEC filings. The
  first of these builds (10:10 UTC) wrote `data/meta.yaml` as though they
  had no source. It dropped the `fec-webl26` and `votehub-polls` file
  entries and counted 0 fabricated VoteHub polls excluded instead of 11,
  so the /data/ page lost its "Polls excluded as fabricated" line. Now a
  build that reuses data keeps those file entries and that count from the
  meta.yaml committed before it (`build.keep_provenance`). The 10:10
  entries were restored from the forecast of record's commit (0ab1b66).
  The data and the forecast of record are unchanged.
- A build that reuses the FEC filings no longer fails when Wikipedia
  respells a nominee's name (a Nov 1 page had "Gordan Heslop" for LA-04's
  "Gordon Heslop"). That nominee's row is left without a filing, as
  intended, instead of breaking the build, which would have stopped the
  scoring after the deadline until the names matched again.

### 2026-11-03 — election night for viewers: seats changing hands, poll closings (no model change)
- `live.json` marks the seats that change hands: `held` (the party holding
  each seat now), the winner's `party`, `flip`, and per chamber `gains`,
  `losses` and the list of `flips`. House seats count by district number
  from the Clerk of the House's member list (published Oct 1, 2026; a
  vacant seat counts for its last member's party), as AP and Wikipedia
  count gains; Senate seats and governorships by incumbent.
  `data/holders/` pins the table.
- `live.json` carries every state's poll closing times (`polls_close`,
  from `curated/poll_closing.yaml`, after 270toWin's table): first and
  last closing, with a note for states split across time zones. The
  simulated nights in `tests/fixtures/live/` (regenerated) call races by
  these times.
- Overnight the refresh re-reads Wikipedia's results boxes, the
  cross-check on civicAPI's calls, every 10 minutes instead of every 30.
- civicAPI's searches take 6–10 s to a first byte when its cache is cold,
  as a once-a-minute poll always finds it, and the web server's first real
  run (05:25 UTC) failed on the 12-second read timeout with no retry. Now
  each read may wait 25 s, twice; the two searches run side by side; and
  the response comes gzipped (47 KB instead of 414).

### 2026-11-01 — election night: live results and the forecast given the calls (no model change)
- `midterms live` fetches every race's count and call from civicAPI
  (civicapi.org; counts from secretaries of state, calls by its decision
  desk) and writes `live.json`: each race's state of play, and each
  chamber's chances *given the races called so far* — the frozen forecast
  of record conditioned on the calls, never on partial counts (method
  §10). The forecast of record itself is untouched, and the scorecard
  still resolves races from Wikipedia.
- The web server runs it every minute through the night; the refresh
  workflow commits `data/site/live.json` as the record (every 10 minutes
  overnight). Contract: docs/site-data.md.
- `summary.json` gains `next_refresh`, when the next refresh starts; and
  a new `changes.json` lists what each refresh changed — the polls that
  entered an average, the races that moved two points or more, the
  chambers (backfilled from today's refresh commits).

### 2026-11-01 — refresh fixes: ratings pinned, a 30-minute chain (no model change)
- Silver Bulletin put its ratings file behind a login on Nov 1, and the
  22:05 UTC refresh failed on the download. The ratings the model has
  always used (Silver Bulletin, January 2026; FiveThirtyEight's 2024
  ratings as the fallback) are now committed in `data/pollster_ratings/`
  with each original file's sha256, and the refresh no longer downloads
  them. Every poll weight is unchanged (`data/pollster_quality.csv` is
  byte-identical).
- An FEC outage no longer stops a refresh either: the build keeps the
  committed filings.
- **Refresh every 30 minutes**, as a chain: each run waits for the next
  slot and dispatches it (`midterms/pipeline/cadence.py`), because GitHub
  ran the 18:17 UTC cron slot at 22:05. Hourly cron runs are only a
  watchdog that restarts the chain. The last half hour before polls open
  still stands down. After the deadline: hourly scoring, then results
  every 10 minutes from 23:00 UTC on election night.

### 2026-11-01 — VoteHub supplement, fabricated polls excluded, election-morning refreshes (data and schedule; no model change)
- **VoteHub's poll feed** (CC BY 4.0) now fills gaps in Wikipedia's poll
  tables. A VoteHub poll is added only when no Wikipedia poll of the same
  race could be the same poll: the same pollster or sponsor within 7 days,
  or the same sample size or topline within 4 days, counts as a match.
  `make verify` re-checks this. Of the 860 matchup polls of 2026 races in
  the feed, 830 were already on Wikipedia; 30 were added in 19 races (21
  inside the averaging window).
- **Fabricated polls excluded** (`curated/excluded_pollsters.yaml`, with
  evidence): Wedgewood Polls, which admitted on Oct 20 that its polls were
  made up, and Median Strategies (August). None were in Wikipedia's
  tables, but VoteHub's feed still carried 11 Wedgewood polls; one would
  have been 48% of Mississippi's Senate average.
- Races that moved, against the same day's Wikipedia-only data: AL-02
  49.0% → 45.8% D, NV-02 28.0% → 24.4%, FL-13 22.2% → 20.3%, WA-03
  87.8% → 85.8%. House control 94.9% (unchanged), Senate 75.4% → 75.5%,
  governors 78.4% → 78.2%.
- **Refresh schedule**: hourly on Nov 3 from 00:17 to 08:17 UTC, because
  GitHub ran the Nov 1 12:17 slot at 13:30 and skipped 06:17. A run that
  starts after 09:30 UTC stands down, so every snapshot that can be the
  record is committed before polls open.

### 2026-11-01 — data fix after the freeze (no model change)
- **FEC matching.** 50 nominee sides had failed to match an FEC filing —
  compound or accented surnames (Wasserman Schultz, Gluesenkamp Perez,
  Trone Garriott, Van Epps, De La Cruz, Luján), a record with swapped name
  fields ("NICK, LALOTA") and a legal-surname filing ("ARENHOLZ, ASHLEY
  HINSON") — and an unmatched side counted as $0 raised, pinning the
  money term at its ±4 cap. Matching now handles all of these (871/906
  matched; the rest are mostly unregistered minor candidates), and an
  unmatched side is *unknown* money, which skips the term rather than
  zeroing it. Races that moved: IA-03 68% → 84% D, WA-03 76% → 88%,
  TX-35 68% → 57%, CA-48 94% → 97%; House control 94.6% → 94.9%.

### 2026-11-01 — model frozen (05:08 UTC; first frozen snapshot 2026-11-01T050841Z)
From here to the deadline only the data changes; any later model change
would be recorded here with its reason.

- **Rating map rescaled** (×1.25, fit on 318 rated statewide races; stable
  whichever cycle is held out). The rating sd is deliberately left at its
  prior: fitting it would let the raters' caution about Democratic-leaning
  polls in 2014–2024 into the model by the back door (method.md §5).
- **Statewide polling backtest** (`midterms backtest`): this exact averaging
  code replayed on 323 Senate and governor races, 2014–2025, three days
  out. It refit the poll-error structure (a race-shared part plus a
  per-poll part that shrinks with the effective number of polls; t(6)
  likelihood) and sized the national error at 3.5 (was 2.8), carried fully
  by Senate and governor races and at 0.7 by the House. The direction of
  the next miss is deliberately not modeled — docs/method.md §8b.
- **Generic-ballot check** against 2018/2020/2022 (FiveThirtyEight's
  archived polls): the House shares the national polling error; its
  interval is, if anything, generous.
- **The website**: midterms.karazajac.io, built from `site/` and the new
  `data/site/*.json` contract (docs/site-data.md); `sim/simulator.mjs`
  reproduces the Python simulator in the browser for the what-if page (CI
  parity test).
- Every poll carries its own source URL (resolved from Wikipedia's
  reference lists); per-race polling-average trend lines with 80% bands.
- Fixes: incumbents matched from the race infobox (Lawler, NY-17, had lost
  his incumbency); Montana's D-side is the independent Bodnar, who outpolls
  the Democrat; Alaska's two Dan Sullivans; ranked-choice final rounds;
  hypothetical-matchup tables excluded; fusion lines merged; RCV "inactive
  ballots" rows dropped; Rothenberg recognized as Inside Elections.
- House fundamentals fit on 739 contested districts (2018, 2022), including
  the national-vote → district translation error.

### 2026-11-01 — first forecast
- Pipeline: 127 Wikipedia pages pinned by revision; partisan lean on the
  2026 lines from The Downballot and DRA block data; FEC individual
  contributions; Silver Bulletin pollster ratings.
- Model: Lite / Classic / Deluxe, 50,000 correlated simulations, the real
  control rules; ex-ante snapshots and the scorecard.

This repository supersedes a May 2026 prototype (a vanilla-JS Monte Carlo
in `KaraZajac/2026-midterms-forecast`, removed on Nov 1).
