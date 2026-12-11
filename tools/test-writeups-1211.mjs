#!/usr/bin/env node
// build-1211b: WRITEUPS2027 keys equal the pool ids, and every card's text and
// textLong equal /workspace/db2027/writeups/versions/CTHL_Card_Backs_v8.json
// (map by pool_id), both directions for textLong (80 in the app, none missing or
// extra). Changed vs data/archive/writeups-2027.pre-2026-12-11b.js (and v7 -> v8)
// are exactly pf977fae, pa062728, pdc823df. Supersedes test-writeups-1210 (archived).
// The json files stay external; a missing one is a FAIL.
//   node tools/test-writeups-1211.mjs
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const V8 = '/workspace/db2027/writeups/versions/CTHL_Card_Backs_v8.json';
const V7 = '/workspace/db2027/writeups/versions/CTHL_Card_Backs_v7.json';
const OLD = path.join(ROOT, 'data/archive/writeups-2027.pre-2026-12-11b.js');
const SHA = '91d0ed593f8ba42cbc2fa28a464bf90c9300e4a4c4239ffe5c3758e533df834b';
const CHANGED = ['pa062728', 'pdc823df', 'pf977fae'];
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };

for(const f of [V8, V7, OLD]) if(!fs.existsSync(f)){ console.log('FAIL  missing ' + f); process.exit(1); }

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

const wuPath = path.join(ROOT, 'data/writeups-2027.js');
const sha = crypto.createHash('sha256').update(fs.readFileSync(wuPath)).digest('hex');
ok(sha === SHA, 'writeups-2027.js sha256', sha);

const v8 = JSON.parse(fs.readFileSync(V8, 'utf8'));
const v7 = JSON.parse(fs.readFileSync(V7, 'utf8'));
ok(Array.isArray(v8.players) && v8.players.length === 683, `v8 json has 683 players (got ${v8.players && v8.players.length})`);
const byId = {}; const dup = [];
for(const p of v8.players){ if(byId[p.pool_id]) dup.push(p.pool_id); byId[p.pool_id] = p; }
ok(dup.length === 0, 'v8 pool_id values are unique', dup.slice(0, 5).join(' '));

const textBad = [], longBad = [], missing = [];
for(const p of v8.players){
  const w = W[p.pool_id];
  if(!w){ missing.push(p.pool_id); continue; }
  if(w.text !== p.text) textBad.push(p.pool_id + ' ' + (p.name || ''));
  if(String(w.textLong || '') !== String(p.textLong || '')) longBad.push(p.pool_id + ' ' + (p.name || ''));
}
ok(missing.length === 0, 'every v8 pool_id is a WRITEUPS2027 key', missing.slice(0, 5).join(' '));
ok(textBad.length === 0, 'every card text equals v8 json text (map by pool_id)', textBad.slice(0, 5).join(' ; '));
ok(longBad.length === 0, 'every textLong equals v8 json textLong, both directions (none missing, none extra)', longBad.slice(0, 5).join(' ; '));
const nLongApp = Object.values(W).filter(w => w.textLong != null && String(w.textLong) !== '').length;
const nLongJson = v8.players.filter(p => p.textLong != null && String(p.textLong) !== '').length;
ok(nLongApp === 80 && nLongJson === 80, `textLong count: app ${nLongApp}, v8 json ${nLongJson} (expected 80 each)`);

const v7By = {}; for(const p of v7.players) v7By[p.pool_id] = p;
const changedV = v8.players.filter(p => {
  const prev = v7By[p.pool_id];
  if(!prev) return true;
  return prev.text !== p.text || String(prev.textLong || '') !== String(p.textLong || '');
}).map(p => p.pool_id).sort();
ok(JSON.stringify(changedV) === JSON.stringify(CHANGED), `ids that changed v7 -> v8 are exactly ${CHANGED.join(', ')}`, changedV.join(','));

const oldW = new Function(fs.readFileSync(OLD, 'utf8') + '\nreturn WRITEUPS2027;')();
const changedOld = [...new Set([...Object.keys(W), ...Object.keys(oldW)])].filter(id => JSON.stringify(W[id] || null) !== JSON.stringify(oldW[id] || null)).sort();
ok(JSON.stringify(changedOld) === JSON.stringify(CHANGED),
  'changed vs data/archive/writeups-2027.pre-2026-12-11b.js are pf977fae, pa062728, pdc823df',
  changedOld.join(','));

const newLong = Object.keys(W).filter(k => W[k].long_approved_date === '2026-12-11');
const honey = 'pf977fae';
ok(newLong.includes(honey) && W[honey].long_approved_by === 'Eno Saris' && String(W[honey].textLong || '').trim(),
  'Honeycutt textLong added, stamped Eno Saris / 2026-12-11');
ok(newLong.filter(k => k !== honey).length === 51 && newLong.filter(k => k !== honey).every(k => W[k].long_approved_by === 'Eno Saris (Steven approved 12/11 8:05 AM ET)' && String(W[k].textLong || '').trim()),
  `51 prior textLong entries keep the 12/11 8:05 AM ET long stamp (${newLong.length} dated 12/11 including Honeycutt)`);

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
