#!/usr/bin/env node
/* 2026-11-28 ACQ + HOME rules for the card-back info bar (data/bio-2027.js, built by tools/bio-build.py
   from MLB Stats API transactions only). Data-level test, no browser:
   - counted typeCodes TR, SFA, CLW, R5 (and DR on a December Rule 5 date); everything else ignored
   - labels: "Drafted YYYY", "Trade from XXX YYYY", "Free agent YYYY", "Intl FA YYYY",
     "Waivers from XXX YYYY", "Rule 5 from XXX YYYY"; no "VIA", no #/overall pick
   - hidden when there is no official transaction to the current club (reported-only deals)
   - a zip code is never shown as HOME or birthplace */
import fs from 'fs'; import path from 'path'; import vm from 'vm';
const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', 'bio-2027.js'), 'utf8') + '\nglobalThis.__B = BIO;', ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', 'seed-2027.js'), 'utf8') + '\nglobalThis.__S = SEED2026;', ctx);
const BIO = ctx.__B, SEED = ctx.__S.players, byName = n => SEED.find(p => p.name === n);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', 'writeups-2027.js'), 'utf8') + '\nglobalThis.__W = WRITEUPS2027;', ctx);
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS  ' : 'FAIL  ') + m + (x && !c ? '  ' + x : '')); if (!c) fails++; };
const acq = n => BIO[byName(n).id].acq;

const RE = { drafted: /^Drafted \d{4}$/, trade: /^Trade( from [A-Z]{2,3})? \d{4}$/, fa: /^Free agent \d{4}$/,
  intl: /^Intl FA \d{4}$/, waivers: /^Waivers( from [A-Z]{2,3})? \d{4}$/, rule5: /^Rule 5( from [A-Z]{2,3})? \d{4}$/ };
const counts = Object.fromEntries(Object.keys(RE).map(k => [k, 0])); let hidden = 0, bad = [];
for (const [id, b] of Object.entries(BIO)) {
  if (!b.acq) { hidden++; continue; }
  const k = Object.keys(RE).find(k => RE[k].test(b.acq)); k ? counts[k]++ : bad.push(id + ' ' + b.acq);
}
ok(bad.length === 0, 'every ACQ is one of the six labels (no VIA, no raw codes)', bad.slice(0, 5).join('; '));
ok(Object.values(counts).every(n => n > 0), 'each label type occurs in the pool: ' + JSON.stringify(counts) + ' hidden ' + hidden);
ok(Object.keys(BIO).length === SEED.length, `BIO covers every seed player (${SEED.length})`);

// one real player per label type
ok(acq('Hunter Brown') === 'Drafted 2019' && BIO[byName('Hunter Brown').id].drft === 'HOU RD 5, 2019', 'Drafted: Hunter Brown "Drafted 2019" (round stays in DRFT, no # or pick)');
ok(acq('Junior Caminero') === 'Trade from CLE 2021', 'Trade: Junior Caminero "Trade from CLE 2021"', acq('Junior Caminero'));
ok(acq('Kaima Taira') === 'Free agent 2026', 'Free agent: Kaima Taira "Free agent 2026"', acq('Kaima Taira'));
ok(acq('Jose Ramirez') === 'Intl FA 2011' && acq('Angel Martinez') === 'Intl FA 2018', 'Intl FA: Jose Ramirez 2011, Angel Martinez 2018');
ok(acq('Brent Rooker') === 'Waivers from KC 2022', 'Waivers: Brent Rooker "Waivers from KC 2022"', acq('Brent Rooker'));
ok(acq('Shane Smith') === 'Rule 5 from MIL 2024' && acq('Kervin Castro') === 'Rule 5 from HOU 2023', 'Rule 5: Shane Smith from MIL 2024, Kervin Castro from HOU 2023 (DR on a Rule 5 date)');

// official 11/25 and 11/27 transactions now count; reported-only deals stay blank
ok(acq('Ha-Seong Kim') === 'Free agent 2026' && acq('Alec Bohm') === 'Free agent 2026' && acq('Jonathan Loáisiga') === 'Free agent 2026', 'Kim (DET 951280), Bohm (KC 951257), Loáisiga (NYY 951125): Free agent 2026');
for (const n of ['Kevin Gausman', 'Foster Griffin', 'Jazz Chisholm Jr.']) ok(acq(n) === undefined, `hidden: ${n} (reported, no official transaction to the club)`);
for (const n of ['Kevin Gausman', 'Foster Griffin', 'Jazz Chisholm Jr.']) ok(/^REPORTED:/.test(byName(n).src) && !/statsapi tx \d/.test(byName(n).src), `${n} src still reported/unofficial`);
for (const [n, tx] of [['Ha-Seong Kim', '951280'], ['Alec Bohm', '951257'], ['Jonathan Loáisiga', '951125'], ['Kaima Taira', '951269']]) ok(new RegExp('^statsapi tx ' + tx + ' \\(').test(byName(n).src), `${n} src is the official "statsapi tx ${tx}" form`, byName(n).src);
ok(acq('Michael Helman') === undefined && acq('Korey Lee') === undefined, 'hidden: elected free agency after the last counted move (Helman, Korey Lee)');

// zip codes are not places
const zip = v => /^[\d\s-]+(,|$)/.test(v || '') || /, \d{4,5}/.test(v || '') || /\b\d{5}\b/.test(v || '');
const zips = Object.entries(BIO).filter(([, b]) => zip(b.home) || zip((b.born || '').replace(/^\d+-\d+-\d+,?\s*/, '')));
ok(zips.length === 0, 'no HOME or birthplace is a zip code', JSON.stringify(zips.slice(0, 3)));
ok(BIO[byName('Chandler Simpson').id].home === undefined, 'Chandler Simpson: HOME hidden (was "30318, GA")');
ok(BIO[byName('Hunter Brown').id].home === 'SAINT CLAIR SHORES, MI', 'a real HOME still shows (Hunter Brown)');

// Chisholm write-up: 2B/MI, exact position sentence, MLB.com contract form, no $34.5M guarantee.
// 12/06 build-1206: the 234-entry import stamps this write-up Eno / 2026-12-06.
const cw = ctx.__W[byName('Jazz Chisholm Jr.').id];
ok(cw && cw.elig === '2B/MI' && cw.approved_by === 'Eno' && cw.approved_date === '2026-12-06', 'Chisholm write-up: elig 2B/MI, approved_by Eno, approved_date 2026-12-06');
ok(cw.text.includes('He is listed at second base. He has always hit right-handers better than lefties, giving manager John Schneider some lineup flexibility.'), 'Chisholm write-up: exact position sentence');
ok(/one-year, \$20 million deal/.test(cw.text) && /\$12\.5 million salary/.test(cw.text) && /\$6 million bonus/.test(cw.text) && /\$1\.5 million buyout/.test(cw.text) && /\$16 million player option for 2028/.test(cw.text) && /\$40 million club option/.test(cw.text), 'Chisholm write-up: 1 yr $20M ($12.5M + $6M + $1.5M buyout), 2028 player option $16M, club option $40M');
ok(!/34\.5/.test(cw.text), 'Chisholm write-up: no $34.5M guarantee wording');
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
