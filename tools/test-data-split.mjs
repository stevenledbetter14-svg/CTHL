#!/usr/bin/env node
// Self-test for the data split (2026-11-16): the baked data blocks moved out of
// index.html into data/*.js. Checks, against the last single-file build:
//   1. every moved const is byte-identical in source and deep-equal in value
//      (old index.html line, evaluated, vs data/*.js, evaluated);
//   2. index.html no longer holds them, loads each file once, in order, before
//      the app script, with ?v=<APP_VER>; the guard covers every file;
//   3. the tools that write data (sync-keepers --write, aav_single_pass --write)
//      edit the data files in a temp copy and keep everything else intact;
//   4. headless Chrome over http and file://: app loads, 0 console errors, the
//      in-page objects equal the old embedded ones;
//   5. a missing data file or a wrong ?v= shows the red CTHL issue + error box.
//   node tools/test-data-split.mjs [--ref <git rev of the pre-split build>] [--no-net]
// --no-net skips the sync-keepers write check (it GETs the official room, read-only).
import { spawn, spawnSync, execFileSync } from 'child_process';
import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import vm from 'vm'; import util from 'util';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const argv = process.argv.slice(2);
const REF = argv.includes('--ref') ? argv[argv.indexOf('--ref') + 1] : 'b5a63b7';   // last single-file build
const NONET = argv.includes('--no-net');
const FILES = [['seed-2027.js', 'SEED2026'], ['aav-2027.js', 'AAV_2027'], ['cards-2027.js', 'CARDS'],
               ['keepers-2027.js', 'KEEPERS2027'], ['rotoid.js', 'ROTOID'], ['logos.js', 'LOGO']];
/* 2026-11-20: data/writeups-2027.js (WRITEUPS2027, Eno-approved card write-ups) is new in this
   build, so it has no old-build baseline: it is in the tag / guard / values-only checks only.
   2026-11-24: data/elig-2027.js stays in the repo but the app no longer loads it. */
/* 2026-11-28: data/bio-2027.js (BIO, card-back info bar) is new, so it has no
   old-build baseline: tag / guard / values-only checks only. */
/* 2026-12-06: data/prospects-2027.js (PROSPECTS2027) is new. Tag, guard, and
   values-only checks only; it has no old-build baseline. */
/* 2026-12-09: data/future-stars-2027.js (FUTURE_STARS_2027) is new. Tag, guard,
   and values-only checks only. Pretty-printed JSON, same as the write-ups file.
   No old-build baseline. The file shape is Eno's; do not flatten it to one line. */
const ALL_FILES = FILES.concat([['writeups-2027.js', 'WRITEUPS2027'], ['bio-2027.js', 'BIO'], ['prospects-2027.js', 'PROSPECTS2027'], ['future-stars-2027.js', 'FUTURE_STARS_2027']]);
const OFFICIAL_ROOM = 'cthl-2027-draft-7dc86b95ad994b0e2663b4d963bd8551';
/* 2026-11-20 rank removal (spec zuck_2026-11-20_package.md 1.2): CARDS.t (provisional Top 100
   rank) is gone and the 51 CARDS.w recaps that led with "No. N on the provisional Top 100
   prospect list" were rebuilt without it (build_writeups.py). The baseline drops t and takes
   exactly those 51 w entries from the current file; they are checked on their own below. */
const RANK_DROP = new Set(['CARDS']);
const RANK_RE = /provisional|Top 100/;
/* 2026-11-16 card lines: tools/p27-card-fields.py appends G/AB/H (hitters) and
   G/L/H/ER/WHIP/KBB (pitchers; KBB = unrounded Steamer SO/BB) to every SEED2026 p27. The baseline is the old
   build minus exactly those keys; nothing else in SEED2026 may differ. */
const CARD_ADD = { H: ['G', 'AB', 'H'], P: ['G', 'L', 'H', 'ER', 'WHIP', 'KBB'] };
const p27Side = q => ('PA' in q) ? 'H' : 'P';
/* 2026-11-16-7 pitching history backfill: tools/pitch-hist-backfill.py appends L H ER WHIP
   (statsapi) to every CARDS.s pitching row as [14..17]. The baseline is the old build
   minus exactly those 4 cells; nothing else in CARDS may differ. */
const stripHist = v => { for(const rows of Object.values(v.s)) for(const r of rows) if(r[1] === 'P') r.splice(14); return v; };
const stripCardVal = (name, v) => { if(name === 'CARDS') return stripHist(v);
  if(name === 'SEED2026') for(const p of v.players) if(p.p27) for(const k of CARD_ADD[p27Side(p.p27)]) delete p.p27[k]; return v; };
const stripCardSrc = (name, l) => name === 'CARDS'
  ? l.replace(/\[\d{4},"P",[^\[\]]*\]/g, r => r.replace(/,-?\d+,-?\d+,-?\d+,"[\d.]*"\]$/, ']'))
  : name !== 'SEED2026' ? l
  : l.replace(/,"G":[-\d.e]+,"AB":[-\d.e]+,"H":[-\d.e]+\}/g, '}').replace(/,"G":[-\d.e]+,"L":[-\d.e]+,"H":[-\d.e]+,"ER":[-\d.e]+,"WHIP":[-\d.e]+,"KBB":[-\d.e]+\}/g, '}');
/* 2026-11-16 keeper sync (b7bed24, Steven's room 48 / $485: +Kevin McGonigle Birdland $20,
   -Angel Martinez) and the AAV rerun on it (reports/aav_run_2026-11-16.md). Keeper-owned data
   is not part of the split: the baseline takes SEED2026.picks + every players[].pick, and the
   AAV_2027 entries of exactly the 16 players that rerun moved, from the current files. Those
   fields are checked on their own below; everything else must still equal the old build. */
const KEEPER_AAV_MOVED = ['p1038f0b', 'p176e0ac', 'p2020362', 'p4720771', 'p4cdd205', 'p67ec326', 'p6b44680', 'p6b4cb24',
                          'p7ebff20', 'p930d6ea', 'p9ccea09', 'p9d1de2a', 'pa72991b', 'pbd0561e', 'pd726c86', 'pdd27a6'];
const KEEPER_OWNED = new Set(['SEED2026', 'AAV_2027']);
/* 2026-11-25 pool refresh (2f12920, SEED_VER 2027-actuals.11). Prior baseline a657ac6:
   phase 1 (22ad47f) struck 24 and added 4; f8a618c reran AAV; f554537 added Espinoza
   (seed, elig, cards); a657ac6 reran AAV again (his cell is {a:0}, no other price moved).
   For these three the baseline is a657ac6 (same card strips on both sides); the other
   consts still equal the old single-file build. The 11/20 baseline was b4f19a6. Ranks were
   already gone, so the CARDS check below only asserts no t and no provisional / Top 100 text. */
/* 2026-11-28 pool refresh (1dbf914, SEED_VER 2027-actuals.12; 11/28 follow-ups: src now official for Kim, Loáisiga, Bohm -> .13): Griffin add, Gausman DET / Chisholm TOR
   restored, seed clubs for Bubic/Gil/Gausman/Chisholm, Rotoworld seed id fixes, AAV rerun (Caminero k 53 -> 55). The refresh ref moves to
   that commit for the same three consts. The 11/25 ref was 2f12920. */
const REFRESH_REF = 'd02c1e6', REFRESHED = new Set(['SEED2026', 'AAV_2027', 'CARDS']);
/* 2026-11-20 Rotoworld harvest (spec zuck_2026-11-20_package.md section 2, tools/rotoworld-harvest.py
   --from-csv): ROTOID gained exactly the matched rows of reports/rotoid_harvest_2026-11-20.csv, appended
   after the stored keys, none replaced. The baseline is the old ROTOID plus those keys. */
const RW_CSV = 'reports/rotoid_harvest_2026-11-20.csv';
const knormJs = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(Jr\.?|Sr\.?|II|III|IV)\b/gi, '').toLowerCase().replace(/[^a-z]/g, '');
const RW_ADD = {};
{ const [hd, ...rows] = fs.readFileSync(path.join(ROOT, RW_CSV), 'utf8').trim().split('\n').map(l => l.split(','));
  const c = Object.fromEntries(hd.map((h, i) => [h, i]));
  for(const r of rows) if(r[c.id]) RW_ADD[knormJs(r[c.name])] = [r[c.slug], r[c.id]]; }
const SEED_VER_BASE = '2027-actuals.18';   // 12/11 build-1211c: version stamp (pool unchanged)
/* 11/25: p.pr on 9 AL Top 100 players the 11/3 import missed. Existing pr on
   the other 42 is still compared to the refresh ref. tools/test-top100-pr.mjs
   pins the nine values. */
const PR_1125 = new Set(['p218e0b7','p8604871','pb8dee08','p6377140','pe8c1474','p3f9d52f','p9e1a8ef','pf92e233','p64ab4f3']);
/* 12/06 build-1206: 31 seed adds appended after the d02c1e6 players. Drops are POOL_OVERRIDES, not seed deletes. */
const ADD_1206 = ["pdf916b9","pa9912d5","p8e401b7","pcab164c","p00aef9e","pa4be290","p0043e7e","pee13242","p0b5ab35","p612bdf8","p33bc9a6","pe38e823","p95e075c","p27a8f82","p9d42fd9","p5e44a2d","p01e36c5","pa0d2e03","p9aed481","p387665f","p94229c4","p0a00474","p5aaf013","p0f32f9b","pba39dca","p8e9a7b0","p405497c","p84256f6","p8890a56","p722d0dd","p1fd27fc"];
/* 12/09 build-1209: JT Quinn appended after the 12/06 players. */
const ADD_1209 = ["p892fccf"];

/* 12/06 build-1206: actuals val updates on existing seed ids. Every other val still equals d02c1e6. */
const VAL_1206 = ["p953f48f","pf10637c","pa5aa3c8","pb64ce42","p2020362","pa4b9a9c","pe7b812a","pe39639b","pe315128","p9d33a01","pbd6b881","p5daf106","p98289fc","p831d03b","pe225715","pe7a4630","p46e4099","p4720771","p83239ef","p9a2ef80","p29acf1a","p1a61dbe","pc6e50df","p7b8444d","pb401ba8","p6760136","pcda6c6f","p1e398f1","pab6286c","pf28c105","pae97ba9","pcca2a92","p5b06258","pcd02c5e","p3898d19","p873be07","p3a82815","peab477d","p46dd022","pd5ab8b4","p256badf","p973f798","pcfbf336","pfaf5549","pdef8833","p5d65a3d","p59a54a7","pf3aed0b","p2085963","pd3bf6d0","p83f73f1","p298cb3a","p30f9705","p84b2805","p4cdd205","pdfd43f3","p7178ba0","pc7ac149","pd17e449","p1818e81","p301850c","p2b872c6","pa12b410","pb4d66a3","pf341e07","pa09f76b","pc770242","p31dec4f","pa84e7a9","p449d239","pa99dce3"];

/* 12/06 build-1206: seed team updates. Every other team still equals d02c1e6. */
const TEAM_1206 = ["pe7a4630","pc6e50df","p9b2bd6c","p7178ba0","p44d82a5","p641cbf1","pb4d66a3","p5051c1c","p31dec4f","pa84e7a9"];

/* 12/06 build-1206: p27 filled or revised on these ids. Card-line keys stay stripped on both sides. */
const P27_1206 = ["pc6e50df","p7178ba0","pb4d66a3","p31dec4f","pa84e7a9"];

/* 12/06 build-1206: card-data adds (suffix of CARDS.s). Existing s/w/f/l/rk still equal d02c1e6 after the hist strip. */
const CARD_S_1206 = ["pa4be290","p9aed481","p0a00474","pc6e50df","pcab164c","p95e075c","p01e36c5","pdf916b9","p7178ba0","p31dec4f","pa9912d5","p8e401b7","p00aef9e","p0043e7e","pee13242","p0b5ab35","p612bdf8","p33bc9a6","pe38e823","p27a8f82","p9d42fd9","p5e44a2d","p387665f","p94229c4","p5aaf013","p0f32f9b","pba39dca","p8e9a7b0","p405497c","p84256f6","p8890a56","p722d0dd","p1fd27fc"];
/* 12/09 build-1209: JT Quinn card-data add (suffix of CARDS.s). */
const CARD_S_1209 = ["p892fccf"];

/* 12/06 build-1206: AAV rerun adds vs c6cf6a7. */
const AAV_ADD_1206 = ["p0043e7e","p00aef9e","p01e36c5","p0a00474","p0b5ab35","p0f32f9b","p1fd27fc","p27a8f82","p303bef8","p31dec4f","p33bc9a6","p387665f","p38fc373","p405497c","p44d82a5","p5aaf013","p5e44a2d","p612bdf8","p7178ba0","p722d0dd","p84256f6","p8890a56","p8e401b7","p8e9a7b0","p94229c4","p95e075c","p9aed481","p9b2bd6c","p9d42fd9","pa0d2e03","pa4be290","pa84e7a9","pa9912d5","pb4d66a3","pba39dca","pc6e50df","pcab164c","pdf916b9","pe38e823","pee13242"];

/* 12/06 build-1206: AAV drops. These ids left through POOL_OVERRIDES, not a silent delete. */
const AAV_DROP_1206 = ["p521b4ab","p71d904f","p727d834","p771c474","p8673472","p9fb9af5","pabd8121","pde0972c"];

/* 12/06 build-1206: AAV rerun price moves vs c6cf6a7. Every other id keeps the c6cf6a7 dollars. */
const AAV_CHG_1206 = ["p06afd4a","p09cafb6","p10a3d6b","p119a72d","p128b2f3","p1292618","p14a0f9e","p14f4733","p15b40ae","p17f5e83","p1818e81","p19f9919","p1e398f1","p2020362","p212a8d9","p218e0b7","p24e4e25","p256badf","p263cfa5","p27e9e06","p29acf1a","p2a96fb1","p2b872c6","p332dd33","p353c631","p3672d6a","p3898d19","p39016fa","p3926305","p3b1287f","p3f9d52f","p449d239","p451abd8","p46dd022","p46e4099","p4720771","p4929ced","p4a23d59","p4ba2e16","p4bc46e0","p4ef8aa3","p537390e","p54dd0ba","p5685d62","p5712424","p5b06258","p5b4b1b7","p5c9bcf3","p5d22ea3","p5d39d0a","p5d65a3d","p5dbe302","p626467b","p6377140","p67ec326","p6b44680","p6b4cb24","p6bae4b5","p6f15b6a","p70c1dca","p72235c","p726e25","p795e822","p7abec53","p7b8f2ab","p7bdc968","p7f1b103","p7f26144","p829542e","p82b3359","p83239ef","p8483f8b","p84b2805","p86ce03f","p87322e2","p895e8b6","p8b0d590","p8c74fc1","p8cdb305","p8fcd7f4","p90fbbd1","p9531985","p953f48f","p95e60af","p96f7374","p973f798","p98289fc","p988af3f","p9c1caaf","p9ccea09","p9d1de2a","p9d33a01","p9fc2d0a","pa4766c5","pa49636a","pa4b9a9c","pa7abe1c","pa881315","pab6286c","pabd0d7f","pae2eb15","pae3a2b7","paee17af","pb02e3d8","pb0a844e","pb34e8ec","pb3cf309","pb4d19ec","pb645dd7","pb8dee08","pb967190","pbd68516","pbd6b881","pbe4c5ce","pc215a82","pc717c06","pc770242","pc7a2ea2","pcc011cd","pcd02c5e","pcda6c6f","pcefe2a1","pd17e449","pd39630d","pd5ab8b4","pd70820f","pd726c86","pdef8833","pdf0a965","pdf2a8b7","pdfd43f3","pe0cfab4","pe225715","pe315128","pe5cfedf","pe7a4630","pe8c1474","pea05754","peab477d","peaefc4d","peb4ed2e","pec2d29a","pf12b4da","pf28c105","pf29d0da","pf373ca5","pf92e233","pf97704","pfa7f0ea","pfaf5549","pfd56a92","pfe3c9c8"];

const keeperBase = (name, old, cur) => {
  if(name === 'SEED2026'){
    old.picks = structuredClone(cur.picks);
    // 12/06 build-1206: settings.taxiOrder is new, inserted after taxiRounds.
    // Copy only that key so the rest of settings still deep-equals.
    if(cur.settings && cur.settings.taxiOrder){
      const next = {};
      for(const k of Object.keys(old.settings)){
        next[k] = old.settings[k];
        if(k === 'taxiRounds') next.taxiOrder = structuredClone(cur.settings.taxiOrder);
      }
      old.settings = next;
    }
    const curBy = new Map(cur.players.map(p => [p.id, p]));
    old.players.forEach((p, i) => {
      const c = cur.players[i];
      p.pick = structuredClone(c.pick);
      // 11/24: CBS 2027 eligibility now lives on the hitter. Pitcher elig is
      // still compared to the refresh ref. tools/test-cbs-elig.mjs pins the
      // hitter strings to data/elig-2027.js.
      if(p.kind === 'H') p.elig = c.elig;
      if(PR_1125.has(p.id)){
        const next = {};
        for(const k of Object.keys(p)){
          next[k] = p[k];
          if(k === 'mkt') next.pr = structuredClone(c.pr);
        }
        old.players[i] = next;
      }
      const row = old.players[i];
      if(VAL_1206.includes(row.id)) row.val = c.val;
      if(TEAM_1206.includes(row.id)) row.team = c.team;
      if(P27_1206.includes(row.id) && c.p27){
        row.p27 = structuredClone(c.p27);
        for(const k of CARD_ADD[p27Side(row.p27)]) delete row.p27[k];
      }
    });
    const have = new Set(old.players.map(p => p.id));
    for(const id of ADD_1206.concat(ADD_1209)){
      if(have.has(id)) continue;
      const p = structuredClone(curBy.get(id));
      if(p && p.p27) for(const k of CARD_ADD[p27Side(p.p27)]) delete p.p27[k];
      old.players.push(p);
    }
  }
  // Royce Lewis (pa72991b) was struck on 11/24 and is in neither AAV object. Copying
  // structuredClone(undefined) would invent an own key that deep-equal sees.
  // 12/06 build-1206: the id set no longer matches d02c1e6. Rebuild in the current
  // key order. Changed and added ids take the rerun; every other id keeps c6cf6a7.
  if(name === 'AAV_2027'){
    const priorText = execFileSync('git', ['-C', ROOT, 'show', 'c6cf6a7:data/aav-2027.js'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const prior = JSON.parse(priorText.match(/const AAV_2027 = (\{.*?\});\n/)[1]);
    const add = new Set(AAV_ADD_1206), chg = new Set(AAV_CHG_1206), drop = new Set(AAV_DROP_1206);
    const next = {};
    for(const id of Object.keys(cur)){
      if(add.has(id) || chg.has(id)) next[id] = structuredClone(cur[id]);
      else if(Object.prototype.hasOwnProperty.call(prior, id)) next[id] = structuredClone(prior[id]);
      else next[id] = { unexpectedAdd: id };
    }
    for(const id of Object.keys(prior)){
      if(!Object.prototype.hasOwnProperty.call(cur, id) && !drop.has(id)) next[id] = structuredClone(prior[id]);
    }
    for(const id of Object.keys(old)) delete old[id];
    Object.assign(old, next);
  }
  if(name === 'ROTOID'){
    Object.assign(old, RW_ADD);
    // 12/02: Travis Bazzana appended after the harvest keys (not in the 11/20 csv).
    old.travisbazzana = ['travis-bazzana', '271791'];
  }
  if(name === 'CARDS'){
    delete old.t;
    for(const id in old.w) if(RANK_RE.test(old.w[id])) old.w[id] = cur.w[id];
    for(const id of CARD_S_1206.concat(CARD_S_1209)){
      const rows = structuredClone(cur.s[id]);
      for(const r of rows) if(r[1] === 'P') r.splice(14);
      old.s[id] = rows;
    }
  }
  return old;
};

let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- 1. old embedded vs new files ---------------- */
const oldHtml = execFileSync('git', ['-C', ROOT, 'show', `${REF}:index.html`], { encoding: 'utf8', maxBuffer: 1 << 26 });
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const constLine = (text, name) => text.split('\n').filter(l => l.startsWith(`const ${name} =`) || l.startsWith(`const ${name}=`));
const OLD = {}, OLDJSON = {};
for(const [f, name] of FILES){
  const refd = REFRESHED.has(name), rev = refd ? REFRESH_REF : REF;
  const lines = constLine(refd ? execFileSync('git', ['-C', ROOT, 'show', `${REFRESH_REF}:data/${f}`], { encoding: 'utf8', maxBuffer: 1 << 26 }) : oldHtml, name);
  ok(lines.length === 1, `old build (${rev}) has one ${name} line`);
  const ctx = vm.createContext({});
  vm.runInContext(lines[0], ctx);
  OLD[name] = structuredClone(vm.runInContext(name, ctx));   // into this realm, so deep-equal can compare
  if(refd) OLD[name] = stripCardVal(name, OLD[name]);
  const src = fs.readFileSync(path.join(ROOT, 'data', f), 'utf8');
  if(RANK_DROP.has(name)) ok(constLine(src, name).length === 1, `data/${f}: one ${name} line (2026-11-20 rank removal: compared by value below)`);
  else if(name === 'ROTOID'){
    const cur = constLine(src, name), oldPre = lines[0].replace(/\};$/, '');
    ok(cur.length === 1 && cur[0].startsWith(oldPre + ',') && Object.keys(RW_ADD).length === 229 && Object.keys(RW_ADD).every(k => !(k in OLD.ROTOID)),
      `data/${f}: old ROTOID entries kept byte-identical as a prefix; +${Object.keys(RW_ADD).length} harvest keys (${RW_CSV}), none replaced`);
  }
  else if(KEEPER_OWNED.has(name)) ok(constLine(src, name).length === 1, `data/${f}: one ${name} line (keeper-owned fields differ by design: compared by value below)`);
  else ok(constLine(src, name).length === 1 && stripCardSrc(name, constLine(src, name)[0]) === (refd ? stripCardSrc(name, lines[0]) : lines[0]), `data/${f}: ${name} source line byte-identical (${lines[0].length} chars)`);
}
const NEW = vm.createContext({});
for(const [f] of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'), NEW, { filename: f });
const OLDCARDS = structuredClone(OLD.CARDS);
for(const [, name] of FILES){ OLD[name] = keeperBase(name, OLD[name], vm.runInContext(name, NEW)); OLDJSON[name] = JSON.stringify(OLD[name]); }
{
  const cur = vm.runInContext('CARDS', NEW), ch = Object.keys(OLDCARDS.w).filter(k => OLDCARDS.w[k] !== cur.w[k]);
  ok(!('t' in cur) && !('t' in OLDCARDS), 'CARDS: no t (provisional Top 100 rank) in the 11/20 baseline or now');
  ok(ch.length === 0 && Object.keys(cur.w).length === Object.keys(OLDCARDS.w).length,
    'CARDS.w: unchanged vs the 11/20 baseline (ranks already removed)', `${ch.length} changed`);
  ok(Object.values(cur.w).every(t => !RANK_RE.test(t)), 'CARDS.w: no recap mentions "provisional" or "Top 100"');
}
for(const [f, name] of FILES){
  if(name === 'ROTOID'){
    const v = vm.runInContext('ROTOID', NEW);
    const ru = vm.runInContext('ROTOURL', NEW);
    ok(Object.keys(v).length === 787, `ROTOID has 787 keys (got ${Object.keys(v).length})`);
    ok(ru && typeof ru === 'object' && !Array.isArray(ru) && Object.keys(ru).length === 8, `ROTOURL has 8 keys (got ${ru ? Object.keys(ru).length : 0})`);
    const missing = Object.keys(OLD[name]).filter(k => JSON.stringify(v[k]) !== JSON.stringify(OLD[name][k]));
    ok(missing.length === 0, 'all previously stored ROTOID keys unchanged', missing.slice(0, 5).join(', '));
    continue;
  }
  const v = stripCardVal(name, structuredClone(vm.runInContext(name, NEW)));
  ok(util.isDeepStrictEqual(v, OLD[name]) && JSON.stringify(v) === OLDJSON[name], `${name}: value deep-equal to the old embedded object (key order too)${name === 'SEED2026' ? ', minus the p27 card-line fields, the 11/16 keeper sync, the 11/24 CBS hitter elig, the 11/25 p.pr on 9 AL Top 100, the 12/06 build-1206 pool patch (31 adds, val, team, p27, taxiOrder), and the 12/09 JT Quinn add' : name === 'AAV_2027' ? ', minus the 12/06 build-1206 AAV rerun (40 added, 8 POOL_OVERRIDES drops, 152 prices); every other id is the c6cf6a7 dollars' : name === 'CARDS' ? ', plus the 12/06 build-1206 card-data adds and the 12/09 JT Quinn card rows' : ''}`);
}
{
  const sd = vm.runInContext('SEED2026', NEW), aav = vm.runInContext('AAV_2027', NEW);
  const kp = sd.picks.filter(k => k.keeper), has = id => kp.some(k => k.pid === id);
  ok(kp.length === 48 && kp.reduce((t, k) => t + k.price, 0) === 512 && has('pabd0d7f') && !has('p6377140') && has('p2020362') && !has('p4720771'),
    'SEED2026 keepers: 48 / $512, Caminero in, Jenkins out (McGonigle still in, Martinez still out)', `${kp.length} / $${kp.reduce((t, k) => t + k.price, 0)}`);
  const pk = new Map(sd.picks.map(k => [k.pid, k]));
  const badPick = sd.players.filter(p => { const k = pk.get(p.id); return k ? !(p.pick && p.pick.team === k.team && p.pick.price === k.price && p.pick.keeper === !!k.keeper) : !!p.pick; });
  ok(badPick.length === 0, 'SEED2026 players[].pick matches picks (one per pick, none extra)', badPick.slice(0, 5).map(p => p.name).join(', '));
  ok(aav.pabd0d7f.k === 63 && aav.p6377140.a === 9 && aav.p6377140.k === undefined && aav.p2020362.k !== undefined && aav.p4720771.k === undefined,
    'AAV_2027: Caminero {k:63}, Jenkins {a:9}; McGonigle still k, Martinez still not');   // 12/06 build-1206: Caminero k 55 -> 63, Jenkins a 10 -> 9
}
{
  const pl = vm.runInContext('SEED2026', NEW).players.filter(p => p.p27);
  const bad = pl.filter(p => !CARD_ADD[p27Side(p.p27)].every(k => typeof p.p27[k] === 'number' && isFinite(p.p27[k])));
  ok(pl.length > 600 && bad.length === 0, `SEED2026: all ${pl.length} p27 lines carry the card fields (H: G AB H · P: G L H ER WHIP KBB)`, bad.slice(0, 5).map(p => p.name).join(', '));
}
for(const [f, name] of ALL_FILES){
  const bare = fs.readFileSync(path.join(ROOT, 'data', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\/\/.*$/gm, '').trim();
  if(name === 'WRITEUPS2027' || name === 'FUTURE_STARS_2027'){
    // Pretty-printed JSON values, not one line and not code.
    // WRITEUPS2027: 12/09 build-1209 import. FUTURE_STARS_2027: 12/09 magazine data, kept in Eno's shape.
    let vals = false;
    try {
      const m = bare.match(new RegExp(`^const ${name} = (\\{[\\s\\S]*\\});\\s*$`));
      const obj = m && JSON.parse(m[1]);
      vals = !!obj && !Array.isArray(obj);
    } catch(e) { vals = false; }
    ok(vals, `data/${f} holds values only (pretty-printed JSON object, no code)`);
  } else if(name === 'ROTOID'){
    const lines = bare.split('\n').map(l => l.trim()).filter(Boolean);
    ok(lines.length === 2 && /^const ROTOID ?= ?\{.*\};$/.test(lines[0]) && /^const ROTOURL ?= ?\{.*\};$/.test(lines[1]),
      `data/${f} holds values only (comments + two consts, no code)`);
  } else ok(new RegExp(`^const ${name} ?= ?\\{.*\\};$`, 's').test(bare) && bare.split('\n').length === 1, `data/${f} holds values only (comments + one const, no code)`);
}

/* ---------------- 2. index.html wiring ---------------- */
const APP_VER = (html.match(/const APP_VER = '([^']+)'/) || [])[1];
ok(!!APP_VER && APP_VER !== (oldHtml.match(/const APP_VER = '([^']+)'/) || [])[1], `APP_VER bumped for the split build (${APP_VER})`);
ok(ALL_FILES.every(([, n]) => constLine(html, n).length === 0), 'index.html no longer defines any moved const');
const tags = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
ok(JSON.stringify(tags) === JSON.stringify(ALL_FILES.map(([f]) => `data/${f}?v=${APP_VER}`)), `one <script src> per data file (${ALL_FILES.length}), in order, each ?v=APP_VER`, tags.join(' '));
const firstApp = html.indexOf('if(DATA_FAIL) throw');
ok(tags.every(t => html.indexOf(t) < firstApp) && html.indexOf('const DATA_FAIL') < firstApp, 'data tags and guard come before the app script');
ok(ALL_FILES.every(([f, n]) => html.includes(`'${f}': typeof ${n} !== 'undefined'`)), 'guard checks every data global');
ok((html.match(/if\(DATA_FAIL\) throw new Error\(DATA_FAIL\);/g) || []).length === 2, 'both app scripts stop on DATA_FAIL');
ok(fs.readFileSync(path.join(ROOT, 'index.html')).length < 300000, `index.html is markup/CSS/code only (${fs.statSync(path.join(ROOT, 'index.html')).size} bytes)`);
ok(SEED_VER_BASE === (html.match(/const SEED_VER = '([^']+)'/) || [])[1], `SEED_VER unchanged (${SEED_VER_BASE})`);

/* ---------------- 3. data-writing tools, on temp copies ---------------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cthl-split-'));
fs.mkdirSync(path.join(tmp, 'data'));
for(const [f] of ALL_FILES) fs.copyFileSync(path.join(ROOT, 'data', f), path.join(tmp, 'data', f));
const nonConst = (t, n) => t.split('\n').filter(l => !l.startsWith(`const ${n}`)).join('\n');
{
  // aav: knock one price off in the copy; --write must restore the block in data/aav-2027.js
  const p = path.join(tmp, 'data', 'aav-2027.js'), orig = fs.readFileSync(p, 'utf8');
  const blk = JSON.parse(orig.match(/const AAV_2027 = (\{.*?\});\n/)[1]);
  const pid = Object.keys(blk).find(k => blk[k].a > 5);
  fs.writeFileSync(p, orig.replace(`"${pid}":{"a":${blk[pid].a}}`, `"${pid}":{"a":${blk[pid].a + 7}}`));
  const r = spawnSync('python3', [path.join(ROOT, 'tools/aav_single_pass.py'), '--root', tmp, '--write'], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const after = fs.readFileSync(p, 'utf8');
  const nb = JSON.parse(after.match(/const AAV_2027 = (\{.*?\});\n/)[1]);
  ok(r.status === 0 && /data\/aav-2027\.js AAV_2027 block updated \(1 entries changed\)/.test(r.stdout) && util.isDeepStrictEqual(nb, blk),
    'aav_single_pass --write rewrites the AAV_2027 block in data/aav-2027.js (1 changed -> back to the run values)', `exit ${r.status} ${(r.stdout.match(/wrote .*/) || [r.stderr.slice(-200)])[0]}`);
  ok(after.startsWith(orig.slice(0, orig.indexOf('/* ================= AAV 2027'))) && after.includes('/* ================= END AAV 2027 ================= */'), 'aav write keeps the file header and END marker');
}
if(!NONET){
  const p = path.join(tmp, 'data', 'seed-2027.js'), orig = fs.readFileSync(p, 'utf8');
  const r = spawnSync('node', [path.join(ROOT, 'tools/sync-keepers.mjs'), '--write', '--seed', p, '--room', OFFICIAL_ROOM], { encoding: 'utf8' });
  const after = fs.readFileSync(p, 'utf8');
  ok(r.status === 0 && /after write \(re-read\).*data\/seed-2027\.js/.test(r.stdout) && /MATCH/.test(r.stdout), 'sync-keepers --write --seed <copy>: writes data/seed-2027.js and re-read verifies', `exit ${r.status}`);
  ok(nonConst(after, 'SEED2026') === nonConst(orig, 'SEED2026'), 'sync-keepers write touches only the SEED2026 line (header comments kept)');
  const c = spawnSync('node', [path.join(ROOT, 'tools/sync-keepers.mjs'), '--check', '--html', path.join(tmp, 'index.html'), '--room', OFFICIAL_ROOM], { encoding: 'utf8' });
  ok(c.status === 0 && /MATCH/.test(c.stdout), 'sync-keepers --html <dir>/index.html (old flag) reads <dir>/data/seed-2027.js');
}
fs.rmSync(tmp, { recursive: true, force: true });

/* ---------------- 4/5. headless Chrome ---------------- */
const PORT = 9800 + Math.floor(Math.random() * 150);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/data-split-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
let pages; for(let i = 0; i < 60; i++){ try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){} await sleep(200); }
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0; const pend = {}; let errs = [];
ws.on('message', m => { const d = JSON.parse(m);
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  if(d.method === 'Fetch.requestPaused'){
    const u = d.params.request.url;   // keep the real room out of it: every Firebase call fails as offline
    if(/firebaseio\.com/.test(u)) send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'InternetDisconnected' });
    else send('Fetch.continueRequest', { requestId: d.params.requestId });
  }
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(expr.slice(0, 60) + ' -> ' + JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });

let hide = null, rewrite = null;   // failure-mode knobs for the server
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }   // Chrome asks for it on its own; not the app's
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || (hide && p === '/data/' + hide)){ r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); return; }
  let body = fs.readFileSync(f);
  if(rewrite && p === '/index.html') body = rewrite(body.toString());
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); r.end(body);
}).listen(0);
const HTTP = `http://127.0.0.1:${srv.address().port}/index.html?room=local`;
const open = async (url, wait = 4000) => { errs = []; await send('Page.navigate', { url }); for(let i = 0; i < wait / 200; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; } await sleep(1500); };

async function healthy(label, url){
  await open(url);
  const st = await ev(`(()=>{ try{ return {ok: DATA_FAIL==='' && !document.getElementById('dataFail'), players: S.players.length, bad: document.getElementById('hdrMark').classList.contains('bad'),
    stamp: document.getElementById('verStamp').textContent, logos: document.querySelectorAll('img[src^="data:image/png"]').length}; }catch(e){ return {err: String(e)}; } })()`);
  ok(st.ok && st.players > 600 && !st.bad, `${label}: app loads from data/*.js (${st.players} players, CTHL not red)`, JSON.stringify(st));
  ok(errs.length === 0, `${label}: 0 console errors`, errs.slice(0, 3).join(' | '));
  for(const [, name] of FILES){
    if(name === 'ROTOID'){
      const st = JSON.parse(await ev(`JSON.stringify({n:Object.keys(ROTOID).length,u:Object.keys(ROTOURL).length})`));
      ok(st.n === 787 && st.u === 8, `${label}: in-page ROTOID 787 / ROTOURL 8`, JSON.stringify(st));
      continue;
    }
    const s = JSON.stringify(stripCardVal(name, JSON.parse(await ev(`JSON.stringify(${name})`))));
    ok(s === OLDJSON[name], `${label}: in-page ${name} equals the old embedded object (${s.length} chars)`);
  }
}
async function broken(label, url, expect){
  await open(url);
  const st = await ev(`({box: (document.getElementById('dataFail')||{}).textContent||'', bad: document.getElementById('hdrMark').classList.contains('bad'),
    title: document.getElementById('hdrTitle').title, visible: !!(document.getElementById('dataFail')||{}).offsetHeight,
    started: (()=>{ try{ return !!S; }catch(e){ return false; } })()})`);
  ok(st.bad && st.visible && expect.test(st.box) && expect.test(st.title) && !st.started, `${label}: red CTHL + error box, app not started`, st.box.slice(0, 140));
}

await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await healthy('http', HTTP);
await healthy('file://', 'file://' + path.join(ROOT, 'index.html'));
hide = 'cards-2027.js';
await broken('http, data/cards-2027.js 404', HTTP, /data\/cards-2027\.js did not load/);
hide = null; rewrite = t => t.replace(`data/logos.js?v=${APP_VER}`, 'data/logos.js?v=2020.01.01-1');
await broken('http, data/logos.js tagged for another build', HTTP, /data\/logos\.js is tagged data\/logos\.js\?v=2020\.01\.01-1, not this build/);
rewrite = null;
{
  const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'cthl-split-file-'));
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(t2, 'index.html'));
  fs.mkdirSync(path.join(t2, 'data'));
  for(const [f] of ALL_FILES) if(f !== 'seed-2027.js') fs.copyFileSync(path.join(ROOT, 'data', f), path.join(t2, 'data', f));
  await broken('file://, data/seed-2027.js missing', 'file://' + path.join(t2, 'index.html'), /data\/seed-2027\.js did not load/);
  fs.rmSync(t2, { recursive: true, force: true });
}

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
