#!/usr/bin/env node
// build-1211: WRITEUPS2027 keys equal the pool ids, and every card's text and
// textLong equal /workspace/db2027/writeups/versions/CTHL_Card_Backs_v7.json
// (map by pool_id), both directions for textLong (79 in the app, none missing or
// extra). Also: the ids whose text changed v6 -> v7 are exactly the 50 cards
// stamped 12/11 in the app. Supersedes test-writeups-1210 (archived in tools/archive/).
// The json files stay external; a missing one is a FAIL.
//   node tools/test-writeups-1211.mjs
import fs from 'fs';
import path from 'path';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const V7 = '/workspace/db2027/writeups/versions/CTHL_Card_Backs_v7.json';
const V6 = '/workspace/db2027/writeups/build-1210/CTHL_Card_Backs_v6.json';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };

for(const f of [V7, V6]) if(!fs.existsSync(f)){ console.log('FAIL  missing ' + f); process.exit(1); }

function loadConst(file, name){
  return new Function(fs.readFileSync(path.join(ROOT, file), 'utf8') + `\nreturn ${name};`)();
}
function loadOverrides(){
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/const POOL_OVERRIDES = (\{[\s\S]*?\});\n\/\* ================= END POOL OVERRIDES/);
  if(!m) throw new Error('no POOL_OVERRIDES');
  return JSON.parse(m[1].replace(/\/\/.*$/gm, ''));
}

const SEED = loadConst('data/seed-2027.js', 'SEED2026');
const W = loadConst('data/writeups-2027.js', 'WRITEUPS2027');
const ov = loadOverrides();
const AL = new Set(String((SEED.settings && SEED.settings.al) || '').split(',').map(x => x.trim().toUpperCase()));
function poolStatus(id){
  const st = (ov.status || {})[id];
  if(!st) return null;
  const t = (ov.team || {})[id];
  if(t && AL.has(String(t).toUpperCase())) return null;
  return String(st);
}
const ex = new Set((ov.exclude || []).map(String));
Object.keys(ov.status || {}).forEach(id => { if(poolStatus(id)) ex.add(String(id)); });
const poolIds = SEED.players.filter(p => !ex.has(String(p.id))).map(p => String(p.id));
const wKeys = Object.keys(W);
const poolSet = new Set(poolIds);
const wSet = new Set(wKeys);
const onlyW = wKeys.filter(id => !poolSet.has(id));
const onlyP = poolIds.filter(id => !wSet.has(id));
ok(wKeys.length === 683 && poolIds.length === 683 && onlyW.length === 0 && onlyP.length === 0,
  'WRITEUPS2027 keys == pool ids exactly (set equality, 683)',
  JSON.stringify({ writeups: wKeys.length, pool: poolIds.length, onlyW: onlyW.slice(0, 5), onlyP: onlyP.slice(0, 5) }));

const v7 = JSON.parse(fs.readFileSync(V7, 'utf8'));
const v6 = JSON.parse(fs.readFileSync(V6, 'utf8'));
ok(Array.isArray(v7.players) && v7.players.length === 683, `v7 json has 683 players (got ${v7.players && v7.players.length})`);
const byId = {}; const dup = [];
for(const p of v7.players){ if(byId[p.pool_id]) dup.push(p.pool_id); byId[p.pool_id] = p; }
ok(dup.length === 0, 'v7 pool_id values are unique', dup.slice(0, 5).join(' '));

const textBad = [], longBad = [], missing = [];
for(const p of v7.players){
  const w = W[p.pool_id];
  if(!w){ missing.push(p.pool_id); continue; }
  if(w.text !== p.text) textBad.push(p.pool_id + ' ' + (p.name || ''));
  if(String(w.textLong || '') !== String(p.textLong || '')) longBad.push(p.pool_id + ' ' + (p.name || ''));
}
ok(missing.length === 0, 'every v7 pool_id is a WRITEUPS2027 key', missing.slice(0, 5).join(' '));
ok(textBad.length === 0, 'every card text equals v7 json text (map by pool_id)', textBad.slice(0, 5).join(' ; '));
ok(longBad.length === 0, 'every textLong equals v7 json textLong, both directions (none missing, none extra)', longBad.slice(0, 5).join(' ; '));
const nLongApp = Object.values(W).filter(w => w.textLong != null && String(w.textLong) !== '').length;
const nLongJson = v7.players.filter(p => p.textLong != null && String(p.textLong) !== '').length;
ok(nLongApp === 79 && nLongJson === 79, `textLong count: app ${nLongApp}, v7 json ${nLongJson} (expected 79 each)`);

const v6By = {}; for(const p of v6.players) v6By[p.pool_id] = p;
const changed = v7.players.filter(p => v6By[p.pool_id] && v6By[p.pool_id].text !== p.text).map(p => p.pool_id).sort();
const stamped = Object.keys(W).filter(k => W[k].approved_date === '2026-12-11').sort();
ok(changed.length === 50 && JSON.stringify(changed) === JSON.stringify(stamped), `ids whose card text changed v6 -> v7 (${changed.length}) are exactly the ids stamped 2026-12-11 (${stamped.length})`);
const newLong = Object.keys(W).filter(k => W[k].long_approved_date === '2026-12-11');
ok(newLong.length === 51 && newLong.every(k => W[k].long_approved_by === 'Eno Saris (Steven approved 12/11 8:05 AM ET)' && String(W[k].textLong || '').trim()), `51 textLong entries carry the 12/11 long stamp (${newLong.length})`);

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
