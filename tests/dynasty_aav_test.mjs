#!/usr/bin/env node
/* Dynasty AAV acceptance (spec dynasty-aav-build-spec-2026-12-02.md section 7).
   Node. Shells out to python3 for the engine runs and golden-compare logic
   reimplemented here (same tolerances: premium +/-0.15, E +/-0.3, fail |$|>=2).
   Eno 12/2: Walker Jenkins and Ryan Sloan keep the premium check, and their E
   check is replaced by revised AAV within $1 of golden (engine-native ETA
   residual). Every other example player still checks E +/-0.3.
   Eric Booth Jr. is the Muncy exception. Golden premium 0.42 was computed with
   the A's Muncy carrying the RW/BA ranks. Eno assigned those ranks to the LAD
   Muncy (571970, not in the pool), so the real build's premium differs. The
   premium check runs --dynasty-ranked ranked_pool_muncy_ath.csv into a temp
   root and compares that premium to golden (+/-0.15). Real-build dollars stay
   within $1 of golden. Swap OUT matches golden exactly; |diff|>=2 must be 0.
   Run: node tests/dynasty_aav_test.mjs
*/
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '1b518c0';
const REPORT = join(ROOT, 'reports/aav_run_2026-12-02.csv');
const GOLDEN = '/workspace/db2027/specs/dynasty_work/golden_expected_aav_2026-12-02.csv';
const FIXTURE = join(ROOT, 'tests/fixtures/dynasty_2026-12-06.csv');
const ENGINE_1202 = 'c6cf6a7';
const TABLE = '/workspace/db2027/specs/dynasty_work/golden_table.md';
const JOIN = '/workspace/db2027/specs/dynasty_work/pool_dynasty_join.csv';
const DYN = '/workspace/db2027/dynasty';
const PREM_TOL = 0.15;
const E_TOL = 0.3;
const FLOOR_OK = new Set(['Eric Booth Jr.', 'Ike Irish']);
const ETA_DOLLAR = new Set(['Walker Jenkins', 'Ryan Sloan']);
const MUNCY_RANKED = '/workspace/db2027/dynasty/ranked_pool_muncy_ath.csv';
const SCRIPT = join(ROOT, 'tools/aav_single_pass.py');

let pass = 0, fail = 0;
const ok = (cond, label, detail = '') => {
  if (cond) pass++; else fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`);
};
const gitShow = (rev, path) => execFileSync('git', ['-C', ROOT, 'show', `${rev}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const num = (v) => {
  if (v == null) return null;
  const t = String(v).trim().replace(/[$,]/g, '');
  if (t === '' || t === '-') return null;
  return Number(t);
};
const parseCSV = (text) => {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(l => l && !l.startsWith('#'));
  const split = (l) => {
    const r = []; let cur = '', q = false;
    for (const c of l) {
      if (c === '"') q = !q;
      else if (c === ',' && !q) { r.push(cur); cur = ''; }
      else cur += c;
    }
    r.push(cur); return r;
  };
  const head = split(lines[0]);
  return lines.slice(1).map(l => Object.fromEntries(head.map((h, i) => [h, split(l)[i] ?? ''])));
};
const loadJs = (src, name) => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(src + `\n;globalThis.__v = ${name};`, ctx);
  return ctx.__v;
};
const pyRound = (x) => {
  const sign = x < 0 ? -1 : 1, a = Math.abs(x), f = Math.floor(a), d = a - f;
  if (Math.abs(d - 0.5) < 1e-9) return sign * (f % 2 === 0 ? f : f + 1);
  return sign * Math.round(a);
};
const agef = (age) => (age <= 22 ? 1 : age <= 24 ? 0.85 : age === 25 ? 0.5 : 0);
const keepPath = (p0) => {
  const k1 = Math.min(Math.ceil(1.5 * p0 - 1e-9), p0 + 5);
  const k2 = Math.min(Math.ceil(1.5 * k1 - 1e-9), k1 + 5);
  return [k1, k2];
};

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const aav = loadJs(readFileSync(join(ROOT, 'data/aav-2027.js'), 'utf8'), 'AAV_2027');
const seed = loadJs(readFileSync(join(ROOT, 'data/seed-2027.js'), 'utf8'), 'SEED2026');
const report = parseCSV(readFileSync(REPORT, 'utf8'));
const golden = parseCSV(readFileSync(GOLDEN, 'utf8'));
const rankedPool = parseCSV(readFileSync(join(DYN, 'ranked_pool.csv'), 'utf8'));
const idSet = (rows) => new Set(rows.map(r => r.pool_id));
const oldPool = (() => { const g = idSet(golden), r = idSet(rankedPool); return g.size === r.size && [...g].every(id => r.has(id)); })();
const byId = Object.fromEntries(seed.players.map(p => [p.id, p]));
const repBy = Object.fromEntries(report.map(r => [r.pool_id, r]));
const goldBy = Object.fromEntries(golden.map(r => [r.pool_id, r]));
const SKIP_POOL = 'ranked pool ids differ from golden_expected_aav_2026-12-02.csv (12/06 pool patch). Old golden file left in place.';
let liveRows = [];
const runRoot = (script, extra) => {
  const dir = mkdtempSync(join(tmpdir(), 'cthl-dyn-'));
  mkdirSync(join(dir, 'data'));
  writeFileSync(join(dir, 'data/seed-2027.js'), readFileSync(join(ROOT, 'data/seed-2027.js')));
  writeFileSync(join(dir, 'data/aav-2027.js'), readFileSync(join(ROOT, 'data/aav-2027.js')));
  const r = spawnSync('python3', [script, '--root', dir, '--write', '--dynasty', 'on', ...extra], {
    encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 24,
  });
  let csv = '';
  const detail = (r.stderr || r.stdout || '').slice(0, 400);
  if (r.status === 0) {
    const reports = readdirSync(join(dir, 'reports')).filter(f => /^aav_run_.*\.csv$/.test(f)).sort();
    csv = readFileSync(join(dir, 'reports', reports.at(-1)), 'utf8');
  }
  rmSync(dir, { recursive: true, force: true });
  return { status: r.status, csv, detail };
};

console.log('--- 12/06 dollar-days ---');
{
  const onRun = runRoot(SCRIPT, ['--dollar-days', 'on']);
  const onRows = onRun.status === 0 ? parseCSV(onRun.csv) : [];
  ok(onRun.status === 0, '--dollar-days on writes a report', onRun.detail);
  const fixture = readFileSync(FIXTURE, 'utf8');
  ok(onRun.status === 0 && onRun.csv === fixture, 'run matches tests/fixtures/dynasty_2026-12-06.csv',
    onRun.status === 0 && onRun.csv !== fixture ? `bytes ${onRun.csv.length} vs ${fixture.length}` : '');
  const ones = onRows.filter(r => r.status !== 'keeper' && Number(r.aav) === 1);
  ok(ones.length === 35, '35 non-keeper $1 players', String(ones.length));   // 12/06 build-1206: dollar-days floor
  const nkRows = onRows.filter(r => r.status !== 'keeper');
  const nkSum = nkRows.reduce((s, r) => s + Number(r.aav), 0);
  const hSum = nkRows.filter(r => r.side === 'H').reduce((s, r) => s + Number(r.aav), 0);
  const pSum = nkRows.filter(r => r.side === 'P').reduce((s, r) => s + Number(r.aav), 0);
  ok(nkSum === 2058 && hSum === 1520 && pSum === 538, `non-keeper AAVs $${nkSum} (H $${hSum} / P $${pSum})`);
  const kRows = onRows.filter(r => r.status === 'keeper');
  const salSum = kRows.reduce((s, r) => s + Number(r.keeper_salary || 0), 0);
  ok(kRows.length === 48 && salSum === 512 && nkSum + salSum === 2570, `keepers ${kRows.length} / $${salSum}, total $${nkSum + salSum} / 250`);
  ok(onRows.filter(r => r.status === 'paid').every(r => Number(r.aav) >= 1), 'every paid non-keeper AAV >= $1');
  const incoming = new Set(), outgoing = new Set();
  for (const row of onRows) {
    if (row.status === 'keeper') continue;
    const old = Number(row.old_aav || 0), neu = Number(row.new_aav || 0);
    if (old === 0 && neu > 0) incoming.add(row.pool_id);
    else if (old > 0 && neu === 0) outgoing.add(row.pool_id);
  }
  ok([...incoming].every(id => !outgoing.has(id)), `swap IN (${incoming.size}) and OUT (${outgoing.size}) are disjoint`);
  liveRows = onRows;
}

console.log('--- A. Budget and slots ---');
{
  const picks = seed.picks.filter(k => k.keeper);
  const sal = picks.reduce((s, k) => s + Number(k.price), 0);
  const salSide = { H: 0, P: 0 };
  for (const k of picks) salSide[byId[k.pid].kind] += Number(k.price);
  let nk = 0, h = 0, p = 0, slots = picks.length;
  const badKeys = [];
  for (const [id, b] of Object.entries(aav)) {
    const keys = Object.keys(b);
    if (keys.some(k => k !== 'a' && k !== 'k') || keys.length === 0) badKeys.push(id);
    if (b.k != null) continue;
    const dollars = Number(b.a) || 0;
    if (dollars > 0) {
      slots++; nk += dollars;
      if (byId[id].kind === 'H') h += dollars; else p += dollars;
    }
  }
  ok(badKeys.length === 0, 'AAV_2027 entries have only a and/or k', badKeys.slice(0, 5).join(', '));
  ok(sal + nk === 2570, `250-slot total $${sal} keeper salaries + $${nk} non-keeper = $${sal + nk}`);
  ok(nk === 2058 && h === 1520 && p === 538, `non-keeper AAVs $${nk} (H $${h} / P $${p})`);
  ok(slots === 250, `exactly 250 slots`, String(slots));
  ok(picks.length === 48 && sal === 512 && salSide.H === 408 && salSide.P === 104,
    `48 keepers / $${sal} (H $${salSide.H} / P $${salSide.P})`);
  if (oldPool) {
    const paid = report.filter(r => r.status === 'paid');
    ok(paid.every(r => Number(r.aav) >= 1), 'every paid non-keeper AAV >= $1');
    const below = report.filter(r => r.status !== 'keeper' && Number(r.aav) > 0 && Number(r.aav) < 2);
    ok(below.every(r => FLOOR_OK.has(r.player)),
      `non-keepers below the $2 floor are only the golden prospect/fringe cases (${[...FLOOR_OK].join(', ')})`,
      below.map(r => `${r.player} $${r.aav}`).join(', ') || 'none');
  } else console.log('SKIP  12/02 below-$2 floor list: ' + SKIP_POOL);
}

console.log('--- B. Example table, swaps, full compare ---');
if (!oldPool) console.log('SKIP  12/02 golden comparisons: ' + SKIP_POOL);
else {
  const examples = [];
  for (const line of readFileSync(TABLE, 'utf8').split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
    if (!cells[0] || cells[0] === 'Player' || cells[0].startsWith('-')) continue;
    examples.push({ player: cells[0], aav: num(cells[2]), premium: num(cells[3]), E: num(cells[4]) });
  }
  ok(examples.length >= 20, `golden table has ${examples.length} player rows`);
  const byName = {};
  for (const row of report) if (!(row.player in byName)) byName[row.player] = row;
  let boothVariant = null;
  const boothVariantPremium = () => {
    if (boothVariant) return boothVariant;
    const dir = mkdtempSync(join(tmpdir(), 'cthl-muncy-'));
    mkdirSync(join(dir, 'data'));
    writeFileSync(join(dir, 'data/seed-2027.js'), readFileSync(join(ROOT, 'data/seed-2027.js')));
    writeFileSync(join(dir, 'data/aav-2027.js'), readFileSync(join(ROOT, 'data/aav-2027.js')));
    const r = spawnSync('python3', [SCRIPT, '--root', dir, '--write', '--dynasty', 'on',
      '--dynasty-ranked', MUNCY_RANKED], {
      encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 24,
    });
    let premium = null, detail = '';
    if (r.status !== 0) detail = (r.stderr || r.stdout || '').slice(0, 300);
    else {
      const reports = readdirSync(join(dir, 'reports')).filter(f => /^aav_run_.*\.csv$/.test(f)).sort();
      const csv = parseCSV(readFileSync(join(dir, 'reports', reports.at(-1)), 'utf8'));
      const found = csv.find(x => x.player === 'Eric Booth Jr.');
      premium = found ? num(found.premium) : null;
      if (!found) detail = 'Eric Booth Jr. missing from the Muncy-variant report';
    }
    rmSync(dir, { recursive: true, force: true });
    boothVariant = { status: r.status, premium, detail };
    return boothVariant;
  };
  for (const ex of examples.slice(0, 20)) {
    const row = byName[ex.player];
    if (!row) { ok(false, `${ex.player} missing from report csv`); continue; }
    const got = Number(row.new_aav);
    ok(Math.abs(got - ex.aav) <= 1, `${ex.player} new_aav $${got} vs golden $${ex.aav} (±$1)`);
    const prem = num(row.premium);
    if (ex.player === 'Eric Booth Jr.') {
      const variant = boothVariantPremium();
      const premOk = variant.status === 0 && variant.premium != null && ex.premium != null
        && Math.abs(variant.premium - ex.premium) <= PREM_TOL;
      ok(premOk,
        `${ex.player} premium ${variant.premium} vs golden ${ex.premium} (±${PREM_TOL}) on ranked_pool_muncy_ath (Muncy exception: ranks belong to LAD 571970, not the A's; real-build premium ${prem})`,
        variant.detail);
      ok(Math.abs(got - ex.aav) <= 1,
        `${ex.player} real-build new_aav $${got} within $1 of golden $${ex.aav} (Muncy exception)`);
    } else {
      const premOk = prem != null && ex.premium != null && Math.abs(prem - ex.premium) <= PREM_TOL;
      ok(premOk, `${ex.player} premium ${prem} vs ${ex.premium} (±${PREM_TOL})`);
    }
    if (ETA_DOLLAR.has(ex.player)) {
      ok(Math.abs(got - ex.aav) <= 1,
        `${ex.player} revised AAV $${got} within $1 of golden $${ex.aav} (engine-native ETA residual; E not held to ±${E_TOL})`);
    } else {
      const eta = num(row.E);
      const etaOk = ex.E == null ? eta == null : eta != null && Math.abs(eta - ex.E) <= E_TOL;
      ok(etaOk, `${ex.player} E ${eta == null ? '-' : eta} vs ${ex.E == null ? '-' : ex.E} (±${E_TOL})`);
    }
  }
  const swaps = (rows, aavKey, statusKey) => {
    const incoming = new Set(), outgoing = new Set();
    for (const row of rows) {
      if (row[statusKey] === 'keeper') continue;
      const old = Number(row.old_aav || 0), neu = Number(row[aavKey] || 0);
      if (old === 0 && neu > 0) incoming.add(row.pool_id);
      else if (old > 0 && neu === 0) outgoing.add(row.pool_id);
    }
    return [incoming, outgoing];
  };
  const names = (rows, ids) => {
    const map = Object.fromEntries(rows.map(r => [r.pool_id, r.player]));
    return [...ids].map(id => map[id] || id).sort();
  };
  const [gin, gout] = swaps(golden, 'revised_aav', 'status_final');
  const [rin, rout] = swaps(report, 'new_aav', 'status');
  ok([...rin].sort().join() === [...gin].sort().join(), `swap IN matches (${rin.size})`, names(report, rin).join(', '));
  const outOk = [...rout].sort().join() === [...gout].sort().join();
  ok(outOk, `swap OUT matches (${rout.size})`,
    outOk ? names(report, rout).join(', ')
      : `only ours: ${names(report, [...rout].filter(id => !gout.has(id))).join(', ') || '-'}; only golden: ${names(golden, [...gout].filter(id => !rout.has(id))).join(', ') || '-'}`);
  let one = 0; const big = [];
  ok(Object.keys(repBy).length === Object.keys(goldBy).length && Object.keys(repBy).every(id => id in goldBy),
    `full compare pool_id set (${Object.keys(repBy).length})`);
  for (const id of Object.keys(repBy)) {
    if (!(id in goldBy)) continue;
    const delta = Number(repBy[id].new_aav) - Number(goldBy[id].revised_aav);
    if (delta === 0) continue;
    if (Math.abs(delta) === 1) one++;
    if (Math.abs(delta) >= 2) big.push(`${repBy[id].player} ${id}: ours ${repBy[id].new_aav} golden ${goldBy[id].revised_aav} diff ${delta > 0 ? '+' : ''}${delta}`);
  }
  console.log(`$1 diffs: ${one}`);
  ok(one >= 0, `$1 diffs counted: ${one} (not a failure)`);
  ok(big.length === 0, `|diff|>=2: ${big.length}`, big.join('; '));
}

console.log('--- C. Invariants ---');
{
  const ranked = rankedPool;
  const rankBy = Object.fromEntries(ranked.map(r => [r.pool_id, r]));
  const overrides = new Set(parseCSV(readFileSync(join(DYN, 'overrides.csv'), 'utf8')).map(r => String(Number(r.mlbam))));
  const missingAge = [];
  const rows = [];
  for (const r of liveRows) {
    const src = rankBy[r.pool_id];
    // 12/06 build-1206: a report row with no ranked-pool age used to throw on src.age.
    if (!src || src.age == null || String(src.age).trim() === '') { missingAge.push(`${r.pool_id} ${r.player}`); continue; }
    rows.push({
      ...r,
      age: Number(src.age),
      mlbam: String(Number(src.mlbam)),
      u: Number(r.unrounded),
      bdrN: num(r.bdr),
      EN: num(r.E),
      baseN: Number(r.base),
      premN: Number(r.premium),
    });
  }
  ok(missingAge.length === 0, 'every 12/06 row has a ranked-pool age', missingAge.slice(0, 5).join(', '));
  for (const side of ['H', 'P']) {
    const group = rows.filter(r => r.bdrN != null && r.side === side).sort((a, b) => a.bdrN - b.bdrN || Number(a.mlbam) - Number(b.mlbam));
    const ladder = group.map(r => r.u).sort((a, b) => b - a);
    group.forEach((r, i) => { r.dyn = ladder[i]; });
  }
  const bounds = rows.filter(r => r.premN < -1e-9 || r.premN > 4 + 1e-9);
  ok(bounds.length === 0, 'no premium negative or above $4.00', bounds.map(r => `${r.player} ${r.premN}`).join(', '));
  const oldPrem = rows.filter(r => r.age >= 26 && r.premN > 1e-9);
  ok(oldPrem.length === 0, 'no player age 26+ on 4/1/27 has a premium', oldPrem.map(r => `${r.player} age ${r.age} ${r.premN}`).join(', '));
  const dv = rows.find(r => r.mlbam === '815888');
  const p0 = Math.max(1, pyRound(dv.baseN));
  const v29 = Math.max(dv.baseN, Math.min(dv.dyn, 25));
  const v28 = (dv.baseN + v29) / 2;
  const [k1, k2] = keepPath(p0);
  const pv = 0.7 * Math.max(0, v28 - k1) + 0.5 * Math.max(0, v29 - k2);
  const at1 = Math.min(4, 0.35 * pv) * agef(dv.age);
  ok(dv.premN <= 0.75 * at1 + 1e-9, `De Vries premium ${dv.premN} <= 0.75 x risk-1.0 premium ${at1}`, `age ${dv.age}`);
  const mono = [];
  for (const side of ['H', 'P']) {
    const group = rows.filter(r => r.EN != null && String(r.pipe_eta).trim() === '2027' && !overrides.has(r.mlbam) && r.side === side)
      .sort((a, b) => a.bdrN - b.bdrN);
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (group[i].bdrN < group[j].bdrN && group[i].EN + 1e-9 < group[j].EN) {
          mono.push(`${group[i].player} E ${group[i].EN} < ${group[j].player} E ${group[j].EN}`);
          break;
        }
      }
    }
  }
  ok(mono.length === 0, 'rank-monotone: better BDR never has a lower E among ETA-2027 non-override players', mono.slice(0, 5).join('; '));
  const up = rows.filter(r => r.bdrN == null && r.EN == null && Number(r.new_aav) > Number(r.old_aav) && r.player !== 'Ike Irish');
  ok(up.length === 0, 'no-BDR players never move up except Ike Irish ($1 fixed)', up.map(r => `${r.player} ${r.old_aav}->${r.new_aav}`).join(', '));

  const runPair = (flag) => {
    const dir = mkdtempSync(join(tmpdir(), 'cthl-dyn-'));
    mkdirSync(join(dir, 'data'));
    writeFileSync(join(dir, 'data/seed-2027.js'), readFileSync(join(ROOT, 'data/seed-2027.js')));
    writeFileSync(join(dir, 'data/aav-2027.js'), readFileSync(join(ROOT, 'data/aav-2027.js')));
    const r = spawnSync('python3', [SCRIPT, '--root', dir, '--write', '--dynasty', flag], {
      encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 24,
    });
    const file = readFileSync(join(dir, 'data/aav-2027.js'));
    rmSync(dir, { recursive: true, force: true });
    return { status: r.status, file, stderr: r.stderr || '', stdout: r.stdout || '' };
  };
  const a1 = runPair('on'), a2 = runPair('on');
  ok(a1.status === 0 && a2.status === 0 && sha256(a1.file) === sha256(a2.file),
    'two --dynasty on writes produce identical data/aav-2027.js hashes',
    a1.status || a2.status ? (a1.stderr || a2.stderr).slice(0, 200) : sha256(a1.file).slice(0, 16));

  if (oldPool) {
    const offDir = mkdtempSync(join(tmpdir(), 'cthl-off-'));
    mkdirSync(join(offDir, 'data'));
    const oldAav = gitShow(BASE, 'data/aav-2027.js');
    writeFileSync(join(offDir, 'data/seed-2027.js'), gitShow(BASE, 'data/seed-2027.js'));
    writeFileSync(join(offDir, 'data/aav-2027.js'), oldAav);
    const off = spawnSync('python3', [SCRIPT, '--root', offDir, '--write', '--dynasty', 'off', '--dollar-days', 'off'], {
      encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 24,
    });
    const offFile = readFileSync(join(offDir, 'data/aav-2027.js'), 'utf8');
    rmSync(offDir, { recursive: true, force: true });
    ok(off.status === 0 && offFile === oldAav, `--dynasty off reproduces ${BASE} data/aav-2027.js byte for byte`,
      off.status ? (off.stderr || '').slice(0, 240) : `bytes ${offFile.length}`);
  } else console.log(`SKIP  --dynasty off vs ${BASE}: ` + SKIP_POOL);

  const vendor = mkdtempSync(join(tmpdir(), 'cthl-c6src-'));
  writeFileSync(join(vendor, 'aav_single_pass.py'), gitShow(ENGINE_1202, 'tools/aav_single_pass.py'));
  writeFileSync(join(vendor, 'dynasty_stage.py'), gitShow(ENGINE_1202, 'tools/dynasty_stage.py'));
  const offCur = runRoot(SCRIPT, ['--dollar-days', 'off']);
  const offOld = runRoot(join(vendor, 'aav_single_pass.py'), []);
  rmSync(vendor, { recursive: true, force: true });
  ok(offCur.status === 0 && offOld.status === 0 && offCur.csv === offOld.csv,
    `--dollar-days off reproduces ${ENGINE_1202} tools/aav_single_pass.py on current inputs`,
    offCur.status || offOld.status ? (offCur.detail || offOld.detail) : `bytes ${offCur.csv.length}`);

  if (oldPool) {
    const cross = parseCSV(readFileSync(join(DYN, 'crosswalk.csv'), 'utf8'));
    const unmatched = parseCSV(readFileSync(join(DYN, 'unmatched_review.csv'), 'utf8'));
    const diffs = parseCSV(readFileSync(join(DYN, 'crosswalk_vs_namejoin.csv'), 'utf8'));
    const poolIds = cross.map(r => r.pool_id), mlbams = cross.map(r => String(Number(r.mlbam)));
    ok(unmatched.length === 0, `crosswalk unresolved 0`, String(unmatched.length));
    ok(cross.length === 648 && new Set(poolIds).size === 648 && new Set(mlbams).size === 648,
      `crosswalk one-to-one mlbam to pool_id (${cross.length})`);
    const onlyMuncy = diffs.length === 1 && diffs[0].pool_id === 'p844a703' && diffs[0].player === 'Max Muncy';
    ok(onlyMuncy, 'crosswalk vs name-join differs only for the documented Max Muncy row',
      diffs.map(r => `${r.pool_id} ${r.player}`).join('; '));
    const joinById = Object.fromEntries(parseCSV(readFileSync(JOIN, 'utf8')).map(r => [r.pool_id, r]));
    const rankedJoin = Object.fromEntries(ranked.map(r => [r.pool_id, r]));
    const unexplained = [];
    for (const id of Object.keys(rankedJoin)) {
      const a = rankedJoin[id], b = joinById[id];
      if (!b) { unexplained.push(id + ' missing from join'); continue; }
      const changed = ['rw', 'ba', 'pipe_eta'].filter(f => (a[f] || '').trim() !== (b[f] || '').trim());
      if (changed.length && id !== 'p844a703') unexplained.push(`${id} ${changed.join('+')}`);
    }
    ok(unexplained.length === 0 && Object.keys(joinById).length === Object.keys(rankedJoin).length,
      'matched (pool_id, rw, ba, pipe_eta) equals pool_dynasty_join.csv except documented Muncy',
      unexplained.slice(0, 5).join('; '));
  } else console.log('SKIP  12/02 crosswalk and pool_dynasty_join: ' + SKIP_POOL);
}

console.log('--- D. No visible dynasty field; keepers untouched ---');
{
  const blob = JSON.stringify(aav);
  ok(!blob.includes('"s"') && !Object.values(aav).some(b => 's' in b), 'no s key anywhere in AAV_2027');
  // 12/06 build-1206: Future Stars shows prospect ETA in index.html. The AAV flag check stays on data/aav-2027.js (a/k only, no s).
  const diff = execFileSync('git', ['-C', ROOT, 'diff', '-U0', BASE, '--', 'data/aav-2027.js'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const added = diff.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++'));
  const ident = added.filter(l => /\b(dynasty|premium|bdr|eta)\b/i.test(l) || /"s"\s*:/.test(l));
  ok(ident.length === 0, 'no dynasty/premium/BDR/ETA/s identifiers added in data/aav-2027.js vs 1b518c0',
    ident.slice(0, 3).join(' | ').slice(0, 300));
  ok(!html.includes('pfloor'), 'no pfloor class used in index.html');
  const sync = spawnSync('node', [join(ROOT, 'tools/sync-keepers.mjs'), '--check'], { encoding: 'utf8', cwd: ROOT });
  const syncOut = (sync.stdout || '') + (sync.stderr || '');
  ok(sync.status === 0 && /MATCH/.test(syncOut) && /48 keepers \/ \$512/.test(syncOut),
    'sync-keepers --check MATCH, 48 keepers / $512', `exit ${sync.status}`);
  const oldHtml = gitShow(BASE, 'index.html');
  const oldSeed = loadJs(gitShow(BASE, 'data/seed-2027.js'), 'SEED2026');
  const curBake = (html.match(/const BAKED_KEEPER_SET = '([^']+)'/) || [])[1];
  const oldBake = (oldHtml.match(/const BAKED_KEEPER_SET = '([^']+)'/) || [])[1];
  ok(curBake === '2027-keeperval.4' && curBake === oldBake, `BAKED_KEEPER_SET byte-identical to ${BASE}`, `${curBake} vs ${oldBake}`);
  ok(JSON.stringify(seed.picks) === JSON.stringify(oldSeed.picks), `SEED2026.picks identical to ${BASE}`);
  const keepNow = readFileSync(join(ROOT, 'data/keepers-2027.js'));
  const keepOld = gitShow(BASE, 'data/keepers-2027.js');
  ok(keepNow.toString() === keepOld, `data/keepers-2027.js byte-identical to ${BASE}`);
  for (const tool of ['test-keeper-aav-fallback.mjs', 'test-stale-keepers.mjs']) {
    const r = spawnSync('node', [join(ROOT, 'tools', tool)], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 24 });
    const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' | ');
    ok(r.status === 0, `${tool} passes`, tail.slice(0, 240));
  }
}

console.log('');
console.log(`PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
