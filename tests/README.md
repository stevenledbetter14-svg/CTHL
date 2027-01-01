# tests/

## Acceptance test: `single_pass_test.mjs`

```
node tests/single_pass_test.mjs [--ref path/to/ref_board.csv]
```

Loads `index.html` in headless Chrome and checks the AAV single pass, the cash check and the
card/Draft List rules against the app. Needs node >= 22 and google-chrome.

Prices are compared against a **reference board**: the latest `tests/fixtures/ref_board_<date>.csv`
(strict: non-keeper AAVs and keeper display values within $1; the compared non-keeper count is
pinned in the test). The fixture is a committed snapshot, not read live from `data/`, so the
test catches any drift between the app board and the signed-off board.

## Reference board rebuild (every pool refresh)

**Run on every pool refresh after sign-off and before merge:**

```
node tools/build-ref-board.mjs           # writes tests/fixtures/ref_board_<date>.csv
node tools/build-ref-board.mjs --check   # exits 1 if the fixture is missing or stale
```

- Inputs: `data/seed-2027.js` (pool, baked keeper picks) and `data/aav-2027.js` (`AAV_2027`);
  `SEED_VER` is read from `index.html`. `<date>` is the date of the last commit touching the inputs.
- The header (`#` lines) records the source commit, `SEED_VER`, input sha256s and the counts.
- Deterministic: same inputs give a byte-identical file. `--check` regenerates and compares; it
  also fails if the data files have uncommitted changes or a newer fixture date is due.
- After a rebuild, update the compared count in `single_pass_test.mjs` (`compared === N`) to the
  header's "priced non-keepers" count, delete the superseded fixture, and commit both together.
- Then rebuild the printed Draft List PDF (pool refresh checklist in `reports/README.md`).

## Other self-tests (in `tools/`)

```
node scripts/check-offseason-il.js      # offseason IL activation guard; see below
node tools/test-card-lines.mjs
node tools/test-seed-safety.mjs
node tools/test-data-split.mjs
node tools/test-no-ranks-writeups.mjs   # no prospect ranks + card write-ups (2026-11-20)
node tools/test-top100-pr.mjs           # AL Top 100 players in the pool carry p.pr (2026-11-25)
node tools/test-rotoworld-links.mjs [--expect 618/723]   # Rotoworld link coverage via the app's rotoUrl() + the 11/28 id fixes, Bazzana 271791, and name/slug mismatch guard (pool 722 → 723; Griffin unlinked; Bazzana was on the generic fallback)
node tools/test-seed-clubs-1128.mjs     # seed rows: Bubic CLE, Gil DET, Gausman DET, Chisholm TOR, none struck (2026-11-28)
node tools/test-card-bio.mjs            # card-back info bar (data/bio-2027.js) and Topps back layout (2026-11-28)
node tools/test-bio-acq.mjs              # ACQ labels (Drafted / Trade from / Free agent / Intl FA / Waivers from / Rule 5 from), zip-code HOME, Chisholm write-up (2026-11-28)
python3 tools/bio-build.py --check      # data/bio-2027.js is current
node tools/test-keeper-aav-fallback.mjs   # un-kept keeper shows curve k, display only (3.6, 2026-11-20)
```

## Offseason IL activation guard

Run before every preview, and on every write-up draft or bulk import before approval:

```sh
node scripts/check-offseason-il.js
node scripts/check-offseason-il.js /path/to/drafts.json
```

The default file is `data/writeups-2027.js`. The check scans both `text` (short card backs) and `textLong` (long-form profiles), including Future Stars, and exits nonzero when it flags content. It never rewrites text.

Administrative offseason IL activations are not player notes. Keep raw transaction notes in the research bank. Retain actual health, rehab, playing-time, and winter ball updates. Only add a sentence to the guard's `ALLOWLIST` after reviewing it as legitimate.

Import write-ups as field-level merges against the current commit, requiring the expected previous text. Produce a diff listing every changed player and field, and fail if an unlisted field changes.
