# CTHL pool refresh 11/28: summary

Branch `build-1128` (preview only; not merged, no room sync). `APP_VER` **2026.11.28-2**, `SEED_VER` **2027-actuals.13** (src for Kim, Loáisiga and Bohm now the official statsapi tx), **723** seed players, Draft List **650** (was 647). Steamer is still the **11/20** FanGraphs pull (11/28 retry: HTTP 403). Solved pot **$3,037.54** (H $2,259.14 / P $778.40), implied inflation **1.1819** (was $3,043.96 / 1.1844 on 11/25; `reports/aav_run_2026-11-28.md`). Keepers **48 / $512**. Cash check $512 + $2,058 = **$2,570**.

## Adds and restorations

| Player | pool_id | MLBAM | Club | Change | Official? | Steamer 11/20 | AAV |
|---|---|---|---|---|---|---|---:|
| Foster Griffin | pa99dce3 | 656492 | CLE | new seed row (`p` + md5(`mlb656492`)[:7]), SP | No: reported 3 yr re-signing (ESPN 11/25, MLB.com 11/26) | 164.6 IP, 3.90 ERA | $12 |
| Kevin Gausman | pfc2e6a5 | 592332 | DET | status `fa` removed; seed team NL → DET (override DET too) | No: reported 1 yr (MLB.com 11/26) | 178.5 IP, 4.08 ERA | $9 |
| Jazz Chisholm Jr. | pd39630d | 665862 | TOR | status `fa` removed; seed team NYY → TOR (override TOR too); CBS elig 2B/MI | No: reported 1 yr (MLB.com 11/27) | 486 PA | $25 |

`src` on the three rows says REPORTED with the source. Recheck list: `/workspace/db2027/refresh-1128/recheck_unofficial_2026-11-28.csv` (Taylor, Gausman, Griffin, Chisholm). Now official in the Stats API and off the list (`cleared_2026-11-28.csv`): Taira (tx 951269), Kim (951280), Bohm (951257), Loáisiga (951125), Gil (951281).

## Id and club fixes

- Kaima Taira keeps pool id `p594ec5d` (write-ups are keyed by it). MLBAM **838343** (TOR SFA tx 951269, 11/27) is now in `match_report.csv` / `values_2027_steamer.csv` and the MLBAM map; Steamer still matches him by FanGraphs id `sa3062990` (`fgId` stays on the seed row). `tools/p27-card-fields.py` now falls back to the FanGraphs playerid when a Steamer row has no xMLBAMID.
- MLBAM filled in the match files for Jake Meyers (676694), Korey Lee (686676; the brief said "Chase Lee", but 686676 is Korey Lee, CHW C, and Chase Lee already has 695445) and Nelson Rada (703185).
- Seed rows now carry the new clubs, not only `POOL_OVERRIDES`: Bubic CLE, Gil DET, Gausman DET, Chisholm TOR (`tools/test-seed-clubs-1128.mjs`).
- Rotoworld seed ids: Jacob Wilson 242595, Julio Rodriguez 48480, Jose Ramirez 48521 (`tools/test-rotoworld-links.mjs` checks them and flags any seed id that disagrees with `ROTOID` or any slug that does not match the player's name).

## Pipeline (11/25 pattern)

`match_wrapper_1128.py` (648 live rows: 640 id, 3 name, 1 fg, 4 unmatched) → `valuation_1128.py` → `project_1128.py` → `p27-card-fields.py --write` → `pending_adds.py scan` + `pull_adds_statsapi.py` (10 stat rows for the three) → `build_card_data.py --inject` (678 players, 3,206 rows) → `mlb-stats-pull.py` + `pitch-hist-backfill.py --write` (351 pitchers, 1,693 rows, 0 differences) → `emit_elig_2027.py` (Chisholm statsapi row added: 2B 137 G, DH 1 G; expected team-mismatch set +Chisholm, CBS still lists NYY) + `apply-cbs-elig.mjs --write` (Chisholm 2B/3B/MI/CI → 2B/MI) → `aav_single_pass.py --write` → movers → ref board.

## AAV

74 moved, max $2 (Caminero $53 K → $55 K). Added to the 250: Chisholm $25, Griffin $12, Gausman $9. Dropped: Anthony Kay, Ben Malgeri, Brandon Young (all were $2). PA/IP vs the 11/25 values: +0 for every returning player; the three adds show "PA/IP new". Full list: `reports/aav_movers_2026-11-28.csv` (column `pa_ip_change_vs_1125`). Top 5: Caminero $55 K, Witt $51, Kurtz $49 K, Alvarez $44, Judge $41.

## Card backs

`data/bio-2027.js` (built by `tools/bio-build.py` from the MLB Stats API only: `notes/player_bio.csv` + `notes/bio_raw` for 648 players, a by-id Stats API cache for the other 75) feeds the new Topps info bar. ACQ labels are provisional pending Eno's ruling on `/workspace/db2027/cards/tx-type-codes-2026-11-28.md`.

## Draft List PDF

Local only, not uploaded: `/workspace/db2027/refresh-1128/CTHL 2027 Draft List - preview 2026-11-28.pdf` (650 players, 15 pages, one club per page, no $ values).

## Not done

- FanGraphs / Steamer re-pull (403).
- Rotoworld harvest for Griffin (unlinked; coverage 617/723).
- Write-ups for Gausman/Griffin/Chisholm beyond the 11/28 batch; Peter's batch to follow.
- Merge / room sync / OneDrive upload (Steven's own go).

## 11/28 follow-ups (Eno review of 7b3d0d3)

- Phone (390px): CTHL badge text 17px, upright, inside the badge; bio text clears the badge; tests measure both.
- Chisholm write-up: elig 2B/MI; "He is listed at second base." sentence; contract led with MLB.com (Matheson 11/27): 1 yr, $20M ($12.5M salary + $6M bonus + $1.5M buyout), 2028 player option $16M (club option $40M if declined). approved_by null.
- Kim (DET 951280), Loáisiga (NYY 951125), Bohm (KC 951257): src is `statsapi tx <id> (date, club signed free agent)`. Gausman, Griffin, Chisholm stay REPORTED with ACQ blank. `SEED_VER` .12 -> .13.
- ACQ rule final: only official transactions TR, SFA, CLW, R5 (and DR on a December Rule 5 date) to the current club; hidden otherwise. Hide-only signals: a later RTN to another club voids the moves in between; a later "elected free agency"/release hides ACQ; non-MLB (winter-league) moves never count. Labels: Drafted YYYY, Trade from XXX YYYY, Free agent YYYY, Intl FA YYYY (non-draft-eligible amateur signing only), Waivers from XXX YYYY, Rule 5 from XXX YYYY. Transactions: `/workspace/db2027/cards/bio/pulltx2.py`.
- A zip code is never shown as HOME or birthplace (Chandler Simpson).
- Gutter between banner/body/info bar 28px -> 18px, triangles 12x16 (phone 10x14) centered in it.
