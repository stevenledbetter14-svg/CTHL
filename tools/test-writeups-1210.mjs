#!/usr/bin/env node
// build-1210: WRITEUPS2027 keys equal the pool ids, and every card's text
// equals /workspace/db2027/writeups/build-1210/CTHL_Card_Backs_v6.json
// (map by pool_id; textLong checked when the v6 record has it). The v6 file
// stays external; missing it is a FAIL.
//   node tools/test-writeups-1210.mjs
import fs from 'fs';
import path from 'path';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const V6 = '/workspace/db2027/writeups/build-1210/CTHL_Card_Backs_v6.json';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };

if(!fs.existsSync(V6)){
  console.log('FAIL  CTHL_Card_Backs_v6.json is missing at ' + V6);
  process.exit(1);
}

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

const v6 = JSON.parse(fs.readFileSync(V6, 'utf8'));
ok(Array.isArray(v6.players) && v6.players.length === 683, `v6 json has 683 players (got ${v6.players && v6.players.length})`);
const byId = {};
const dup = [];
for(const p of v6.players){
  if(byId[p.pool_id]) dup.push(p.pool_id);
  byId[p.pool_id] = p;
}
ok(dup.length === 0, 'v6 pool_id values are unique', dup.slice(0, 5).join(' '));

const textBad = [], longBad = [], missing = [];
for(const p of v6.players){
  const w = W[p.pool_id];
  if(!w){ missing.push(p.pool_id); continue; }
  if(w.text !== p.text) textBad.push(p.pool_id + ' ' + (p.name || ''));
  if(p.textLong != null && String(p.textLong) !== ''){
    if(String(w.textLong || '') !== String(p.textLong)) longBad.push(p.pool_id + ' ' + (p.name || ''));
  }
}
ok(missing.length === 0, 'every v6 pool_id is a WRITEUPS2027 key', missing.slice(0, 5).join(' '));
ok(textBad.length === 0, 'every card text equals v6 json text (map by pool_id)', textBad.slice(0, 5).join(' ; '));
ok(longBad.length === 0, 'textLong equals v6 json when present', longBad.slice(0, 5).join(' ; '));

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
