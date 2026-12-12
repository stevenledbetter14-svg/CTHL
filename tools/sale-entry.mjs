#!/usr/bin/env node
// Eno's sale path into a draft room. Writes picks, poolAdds and audit only.
//   node tools/sale-entry.mjs sale --room <id> --say "Witt $64 to Sis n Son"
//   node tools/sale-entry.mjs sale --room <id> --player X --price N --team T
//   node tools/sale-entry.mjs sale --room <id> --say "Jon Doe $3 to Money" --add --org BAL --pos SS
//   node tools/sale-entry.mjs add  --room <id> --name "Jon Doe" --org BAL --pos SS
//   node tools/sale-entry.mjs undo --room <id>
//   node tools/sale-entry.mjs log  --room <id> [--n 20]
// --room is required. The official room is refused unless --official is passed.
// Default store is Firebase REST. --mock-dir <dir> uses <dir>/<room>.json and no network.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import vm from 'node:vm';
import { args, OFFICIAL_ROOM, getRoom, roomUrl } from './room-lib.mjs';
import { matchTeam, matchPlayer, parseSay } from './sale-lib.mjs';

const HIT = new Set(['C','1B','2B','3B','SS','OF','DH','MI','CI','UT']);
const PIT = new Set(['SP','RP','P']);
function usage(msg){ if(msg) console.error(msg); console.error('usage: node tools/sale-entry.mjs <sale|add|undo|log> --room <id> [...]'); process.exit(64); }
function dieFlag(flag, candidates, asJson){
  const text = flag.startsWith('FLAG:') ? flag : 'FLAG: ' + flag;
  const list = (candidates || []).slice(0, 5);
  if(asJson) console.log(JSON.stringify({ok:false, flag:text, candidates:list}));
  else {
    const bits = list.map(c => c.name ? (c.team ? `${c.name} (${c.team})` : c.name) : (c.team || '')).filter(Boolean);
    console.log(bits.length ? text + ': ' + bits.join(', ') : text);
  }
  process.exit(2);
}
function kindOf(pos){
  const p = String(pos || '').trim().toUpperCase();
  if(HIT.has(p)) return {kind:'H', elig:p};
  if(PIT.has(p)) return {kind:'P', elig:p};
  return null;
}
function draftPid(name, org){
  const h = crypto.createHash('sha1').update(name.trim().toLowerCase() + '|' + org.trim().toUpperCase()).digest('hex');
  return 'pd' + h.slice(0, 7);
}
function makeAdd(name, org, pos, t){
  const k = kindOf(pos);
  const row = {id:draftPid(name, org), name:name.trim(), team:org.trim().toUpperCase(), kind:k.kind, elig:k.elig, val:0, added:true, draftDayAdd:true, addedT:t};
  if(k.kind === 'H') Object.assign(row, {AB:0, H:0, R:0, HR:0, RBI:0, SB:0});
  else Object.assign(row, {IP:0, ERA:0, W:0, SV:0, SO:0, BB:0});
  return row;
}
function loadSeed(){
  const code = fs.readFileSync(new URL('../data/seed-2027.js', import.meta.url), 'utf8');
  const seed = vm.runInNewContext(code + '\nSEED2026;', {});
  if(!seed || !seed.players) throw new Error('SEED2026.players missing');
  return seed;
}
function parts(p){ return String(p).split('/').filter(Boolean); }
function parent(root, ps, create){
  let n = root;
  for(let i = 0; i < ps.length - 1; i++){
    if(n[ps[i]] == null || typeof n[ps[i]] !== 'object'){ if(!create) return null; n[ps[i]] = {}; }
    n = n[ps[i]];
  }
  return n;
}
function mockBackend(dir, roomId){
  const file = path.join(dir, roomId + '.json');
  const read = () => fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) || {}) : {};
  const save = d => { fs.mkdirSync(dir, {recursive:true}); fs.writeFileSync(file, JSON.stringify(d)); };
  return {
    async read(){ return read(); },
    async put(p, val){ const d = read(); const ps = parts(p); parent(d, ps, true)[ps.at(-1)] = val; save(d); },
    async patch(p, val){ const d = read(); let n = d; for(const k of parts(p)){ if(n[k] == null || typeof n[k] !== 'object') n[k] = {}; n = n[k]; } Object.assign(n, val); save(d); },
    async del(p){ const d = read(); const ps = parts(p); const n = parent(d, ps, false); if(n) delete n[ps.at(-1)]; save(d); }
  };
}
function fbBackend(roomId){
  const hit = async (method, p, val) => {
    const url = roomUrl(roomId, p) + (method === 'DELETE' ? '' : '?print=silent');
    const r = await fetch(url, {method, body: val === undefined ? undefined : JSON.stringify(val), signal: AbortSignal.timeout(20000)});
    if(!r.ok) throw new Error(`${method} ${p}: HTTP ${r.status} ${await r.text()}`);
  };
  return {
    async read(){ const d = await getRoom(roomId); return d && typeof d === 'object' ? d : {}; },
    put:(p, val) => hit('PUT', p, val), patch:(p, val) => hit('PATCH', p, val), del:p => hit('DELETE', p)
  };
}
function poolOf(seed, room){
  const out = seed.players.slice();
  const have = new Set(out.map(p => String(p.id)));
  for(const [k, e] of Object.entries(room.poolAdds || {})){
    if(!e || typeof e !== 'object') continue;
    const id = String(e.id != null ? e.id : k);
    if(have.has(id)) continue;
    out.push({...e, id}); have.add(id);
  }
  return out;
}
function takenOf(room){
  const s = new Set();
  for(const [k, v] of Object.entries(room.picks || {})){ s.add(String(k)); if(v && v.pid != null) s.add(String(v.pid)); }
  for(const [k, v] of Object.entries(room.taxi || {})){ s.add(String(k)); if(v && v.pid != null) s.add(String(v.pid)); }
  return s;
}
function held(room, pid){
  const id = String(pid), picks = room.picks || {};
  if(picks[id]) return picks[id];
  for(const v of Object.values(picks)) if(v && String(v.pid) === id) return v;
  const taxi = room.taxi || {};
  const t = taxi[id] || Object.values(taxi).find(v => v && String(v.pid) === id);
  return t ? {team:t.team, price:t.price != null ? t.price : 0, name:t.name, pid:t.pid, taxi:true} : null;
}
const keyFor = t => String(t).padStart(16, '0') + '-' + crypto.randomBytes(2).toString('hex');

const a = args();
const cmd = a._[0];
const asJson = a.json === true;
if(!cmd || a._.length !== 1 || !['sale','add','undo','log'].includes(cmd)) usage();
if(!a.room || a.room === true) usage('Refusing: --room <id> is required.');
const room = String(a.room);
if(room === OFFICIAL_ROOM && a.official !== true){
  console.error(`Refusing: ${room} is the official draft room. Pass --official to write it. Nothing was read or written.`);
  process.exit(64);
}
if(room === OFFICIAL_ROOM) console.error('OFFICIAL ROOM warning: writing to the live draft room.');

let say = null, adding = false, addOnly = null;
if(cmd === 'sale'){
  adding = a.add === true;
  if(a.say && a.say !== true) say = parseSay(a.say);
  else if(a.player && a.player !== true && a.price !== undefined && a.price !== true && a.team && a.team !== true){
    if(!/^\d+$/.test(String(a.price))) usage('Price must be a non-negative integer.');
    say = {player:String(a.player), price:Number(a.price), team:String(a.team)};
  } else usage('sale needs --say "..." or --player, --price and --team.');
  if(!say) usage('Could not parse --say. Expected "Player $N to Team".');
  if(adding && (!(a.org && a.org !== true) || !(a.pos && a.pos !== true))) usage('sale --add needs --org and --pos.');
  if(adding && !kindOf(a.pos)) usage('--pos must be C,1B,2B,3B,SS,OF,DH,MI,CI,UT or SP,RP,P.');
} else if(cmd === 'add'){
  if(!(a.name && a.name !== true) || !(a.org && a.org !== true) || !(a.pos && a.pos !== true)) usage('add needs --name, --org and --pos.');
  addOnly = {name:String(a.name).trim(), org:String(a.org).trim().toUpperCase(), pos:String(a.pos).trim().toUpperCase()};
  if(!addOnly.name || !addOnly.org || !addOnly.pos) usage('add needs --name, --org and --pos.');
  if(!kindOf(addOnly.pos)) usage('--pos must be C,1B,2B,3B,SS,OF,DH,MI,CI,UT or SP,RP,P.');
} else if(cmd === 'log' && a.n === true) usage('--n needs a number.');
else if(cmd === 'log' && a.n !== undefined && !/^\d+$/.test(String(a.n))) usage('--n must be a non-negative integer.');

const db = (a['mock-dir'] && a['mock-dir'] !== true) ? mockBackend(String(a['mock-dir']), room) : fbBackend(room);
const flagMatch = (kind, input, res) => dieFlag(`${res.reason === 'ambiguous' ? 'ambiguous' : 'unmatched'} ${kind} "${input}"`, res.candidates, asJson);

function auditsOf(roomData){ return Object.entries(roomData.audit || {}).map(([key, v]) => ({key, ...v})); }
async function touchMeta(t){ await db.patch('/meta', {lastWriter:'eno-sale-entry', t}); }
function emit(obj, line){ if(asJson) console.log(JSON.stringify(obj)); else console.log(line); }

async function writeAdd(row, input, scores){
  const key = keyFor(row.addedT);
  await db.put('/poolAdds/' + row.id, row);
  await db.put('/audit/' + key, {t:row.addedT, action:'add', by:'eno', pid:row.id, name:row.name, team:row.team, price:null, input, scores});
  return key;
}
async function run(){
  const seed = loadSeed();
  const teams = (seed.settings && seed.settings.teams) || [];
  const roomData = await db.read();
  if(cmd === 'log'){
    const n = a.n === undefined ? 20 : Number(a.n);
    const rows = auditsOf(roomData).sort((x, y) => (x.t - y.t) || String(x.key).localeCompare(String(y.key)));
    for(const e of rows.slice(-n)){
      const price = e.price == null ? '' : ' $' + e.price;
      console.log(`${e.action} ${e.name || ''}${e.team ? ' ' + e.team : ''}${price}${e.undoes ? ' undoes ' + e.undoes : ''}`.replace(/\s+/g, ' ').trim());
    }
    return;
  }
  if(cmd === 'undo'){
    const audits = auditsOf(roomData);
    const undone = new Set(audits.filter(e => e.action === 'undo' && e.undoes).map(e => e.undoes));
    const sales = audits.filter(e => e.action === 'sale' && !undone.has(e.key)).sort((x, y) => (y.t - x.t) || y.key.localeCompare(x.key));
    const target = sales.find(s => {
      const p = held(roomData, s.pid);
      return p && !p.keeper && !p.taxi && String(p.pid) === String(s.pid) && p.team === s.team && Number(p.price) === Number(s.price);
    });
    if(!target) dieFlag('nothing to undo', [], asJson);
    const pick = held(roomData, target.pid);
    const t = Date.now(), key = keyFor(t);
    await db.del('/picks/' + target.pid);
    await db.put('/audit/' + key, {t, action:'undo', by:'eno', pid:pick.pid, name:pick.name, team:pick.team, price:pick.price, input:target.input || '', scores:target.scores || {}, undoes:target.key, pick});
    await touchMeta(t);
    const stays = !!(roomData.poolAdds && roomData.poolAdds[target.pid] && roomData.poolAdds[target.pid].draftDayAdd);
    emit({ok:true, action:'undo', pid:pick.pid, name:pick.name, team:pick.team, price:pick.price, key},
      `UNDID ${pick.name} → ${pick.team} $${pick.price}` + (stays ? ` (draft-day add ${target.pid} stays in the pool)` : ''));
    return;
  }
  if(cmd === 'add'){
    const pool = poolOf(seed, roomData);
    const ex = matchPlayer(addOnly.name, pool, takenOf(roomData));
    if(ex.ok) dieFlag(`already in the pool as ${ex.player.name}`, [], asJson);
    if(ex.reason === 'ambiguous') flagMatch('player', addOnly.name, ex);
    const row = makeAdd(addOnly.name, addOnly.org, addOnly.pos, Date.now());
    if(pool.some(p => String(p.id) === row.id)) dieFlag(`pool id ${row.id} already exists`, [], asJson);
    const key = await writeAdd(row, addOnly.name, {player:1, team:null});
    await touchMeta(row.addedT);
    emit({ok:true, action:'add', pid:row.id, name:row.name, team:row.team, price:null, key}, `ADDED ${row.name} (${row.team} ${row.elig}) ${row.id}`);
    return;
  }
  const tm = matchTeam(say.team, teams);
  if(!tm.ok) flagMatch('team', say.team, tm);
  let pool = poolOf(seed, roomData);
  const taken = takenOf(roomData);
  let pending = null;
  const t0 = Date.now();
  if(adding){
    const ex = matchPlayer(say.player, pool, taken);
    if(ex.ok) dieFlag(`already in the pool as ${ex.player.name}`, [], asJson);
    if(ex.reason === 'ambiguous') flagMatch('player', say.player, ex);
    pending = makeAdd(say.player, String(a.org), String(a.pos), t0);
    if(pool.some(p => String(p.id) === pending.id)) dieFlag(`pool id ${pending.id} already exists`, [], asJson);
    pool = pool.concat([pending]);
  }
  const pm = matchPlayer(say.player, pool, taken);
  if(!pm.ok) flagMatch('player', say.player, pm);
  const have = held(roomData, pm.player.id);
  if(have) dieFlag(`${pm.player.name} already sold to ${have.team} for $${have.price}`, [], asJson);
  const input = (a.say && a.say !== true) ? String(a.say) : `${say.player} $${say.price} to ${say.team}`;
  if(pending) await writeAdd(pending, input, {player:1, team:tm.score});
  const t = pending ? t0 + 1 : t0;
  const pick = {pid:pm.player.id, name:pm.player.name, team:tm.team, price:say.price, keeper:false, taxi:false, t};
  const key = keyFor(t);
  await db.put('/picks/' + pick.pid, pick);
  await db.put('/audit/' + key, {t, action:'sale', by:'eno', pid:pick.pid, name:pick.name, team:pick.team, price:pick.price, input, scores:{player:pm.score, team:tm.score}});
  await touchMeta(t);
  const line = (pending ? `ADDED ${pending.name} (${pending.team} ${pending.elig}) ${pending.id} · ` : '') + `${pick.name} → ${pick.team} $${pick.price}`;
  emit({ok:true, action:'sale', pid:pick.pid, name:pick.name, team:pick.team, price:pick.price, key}, line);
}
run().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
