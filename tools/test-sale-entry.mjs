#!/usr/bin/env node
// Sale entry: offline mock room (backup file only) plus one Firebase leg
// against cthl-2027-mock-1211d. Never calls the official room.
//   node tools/test-sale-entry.mjs
import { spawnSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'node:vm';
import { OFFICIAL_ROOM, getRoom, roomUrl } from './room-lib.mjs';
import { TEAM_ALIASES, matchPlayer, matchTeam, normName, parseSay } from './sale-lib.mjs';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const CLI = path.join(ROOT, 'tools/sale-entry.mjs');
const MOCK = 'cthl-2027-mock-1211d';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const run = args => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', timeout: 20000 });

if(MOCK === OFFICIAL_ROOM || !MOCK.startsWith('cthl-2027-mock-')){
  console.log('FAIL  mock room id is not a mock');
  process.exit(1);
}

const bakDir = '/workspace/db2027/room-backups';
const bakName = fs.readdirSync(bakDir).filter(f => /^cthl-2027-draft-7dc86b95ad994b0e2663b4d963bd8551-.*\.json$/.test(f)).sort().at(-1);
const seedRoom = JSON.parse(fs.readFileSync(path.join(bakDir, bakName), 'utf8')).data;
const seed = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/seed-2027.js'), 'utf8') + '\nSEED2026;', {});
const teams = seed.settings.teams;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sale-1211d-'));
const file = path.join(tmp, MOCK + '.json');
const base = ['--room', MOCK, '--mock-dir', tmp];
const keeperKey = d => Object.values(d.picks || {}).filter(k => k.keeper).map(k => `${k.pid}|${k.team}|${k.price}`).sort().join(',');
const keeperDollars = d => Object.values(d.picks || {}).filter(k => k.keeper).reduce((s, k) => s + (+k.price || 0), 0);
const keeperN = d => Object.values(d.picks || {}).filter(k => k.keeper).length;
const baseKeys = keeperKey(seedRoom);
const taken0 = new Set(Object.values(seedRoom.picks || {}).map(k => String(k.pid)));
const free = pred => seed.players.find(p => pred(p) && !taken0.has(String(p.id)));
const reset = () => fs.writeFileSync(file, JSON.stringify(seedRoom));
const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const sale = (say, more = []) => run(['sale', ...base, '--say', say, ...more]);
function keepersSame(d, label){
  ok(keeperN(d) === 48 && keeperDollars(d) === 512 && keeperKey(d) === baseKeys, label, `${keeperN(d)} / $${keeperDollars(d)}`);
}
function draftPid(name, org){
  return 'pd' + crypto.createHash('sha1').update(name.trim().toLowerCase() + '|' + org.trim().toUpperCase()).digest('hex').slice(0, 7);
}

ok(keeperN(seedRoom) === 48 && keeperDollars(seedRoom) === 512, `backup ${bakName} is 48 keepers / $512`);

/* l) pure lib */
ok(normName('José Berríos') === 'jose berrios', 'normName strips accents');
ok(normName('Bobby Witt Jr.') === 'bobby witt' && normName('Daniel Lynch IV') === 'daniel lynch', 'normName drops Jr/IV');
ok(normName('Sisolak & Son') === 'sisolak and son' && normName('sis n son') === 'sis and son', 'normName & and n');
ok(normName("O'Neill") === 'oneill' && normName('  ') === '', 'normName punctuation and blank');
const aliasTeams = Object.entries(TEAM_ALIASES);
const aliasOwner = new Map();
let aliasCross = false;
for(const [team, xs] of aliasTeams){
  for(const n of [team, ...xs].map(normName)){
    if(aliasOwner.has(n) && aliasOwner.get(n) !== team) aliasCross = true;
    else aliasOwner.set(n, team);
  }
}
ok(aliasTeams.length === 10 && !aliasCross, 'team aliases do not collide');
ok(matchTeam('sis n son', teams).team === 'Sisolak & Son' && matchTeam('Sis & Son', teams).score === 1, 'alias teams sis n son / Sis & Son');
ok(matchTeam('express', teams).team === 'Xpress' && matchTeam('express', teams).how === 'alias', 'express is an alias of Xpress');
const xpres = matchTeam('Xpres', teams);
ok(xpres.ok && xpres.team === 'Xpress' && xpres.how === 'fuzzy' && xpres.score >= 0.8, 'Xpres fuzzy-matches Xpress', JSON.stringify(xpres));
ok(matchTeam('Dealers', teams).how === 'exact' && !matchTeam('zzzz-no-team', teams).ok, 'exact team and unmatched team');
const ambT = matchTeam('Smth', ['Smith', 'Smyth']);
ok(!ambT.ok && ambT.reason === 'ambiguous' && ambT.candidates.length === 2, 'tied team ratios are ambiguous');
const fake = [{id:'1', name:'Ada Smith', team:'NYY'}, {id:'2', name:'Bea Smith', team:'BOS'}];
ok(matchPlayer('Smith', fake, ['1']).player.id === '2', 'tie prefers the single unsold player');
ok(!matchPlayer('Smith', fake, []).ok && matchPlayer('Smith', fake, ['1', '2']).reason === 'ambiguous', 'two unsold or two sold stay ambiguous');
const witt = free(p => p.name === 'Bobby Witt Jr.');
const berrios = free(p => p.name === 'José Berríos');
const lopez = free(p => p.name === 'Pablo López');
const guerrero = free(p => p.name === 'Vladimir Guerrero Jr.');
ok(!!witt && matchPlayer('Witt', seed.players, []).player.id === witt.id, 'last name Witt');
ok(matchPlayer('Bobby Witt', seed.players, []).player.id === witt.id, 'suffix-stripped Bobby Witt');
ok(matchPlayer('Jose Berrios', seed.players, []).player.id === berrios.id, 'accent-insensitive Jose Berrios');
ok(parseSay('Witt $64 to Sis n Son').price === 64 && parseSay('Witt $64 to Sis n Son').team === 'Sis n Son', 'parseSay dollar to');
ok(parseSay('Bobby Witt Jr 64 Sis & Son').player === 'Bobby Witt Jr' && parseSay('Witt for 64 to Money').team === 'Money', 'parseSay bare price and for/to');
ok(parseSay('Witt for $64 to Money').price === 64 && parseSay('no price here') === null && parseSay('') === null, 'parseSay for-$ and rejects');

/* a) exact sale */
reset();
{
  const r = sale('Bobby Witt Jr. $64 to Sisolak & Son', ['--json']);
  const j = r.status === 0 ? JSON.parse(r.stdout) : {};
  const d = read();
  const pick = d.picks && d.picks[j.pid];
  const aud = Object.values(d.audit || {});
  ok(r.status === 0 && j.ok && j.action === 'sale' && j.price === 64 && j.team === 'Sisolak & Son', 'a) exact sale exits 0', r.stderr || r.stdout);
  ok(pick && pick.pid === j.pid && pick.name === 'Bobby Witt Jr.' && pick.team === 'Sisolak & Son' && pick.price === 64 && pick.keeper === false && pick.taxi === false && typeof pick.t === 'number'
    && Object.keys(pick).sort().join() === 'keeper,name,pid,price,t,taxi,team', 'a) pick shape', JSON.stringify(pick));
  ok(aud.length === 1 && aud[0].action === 'sale' && aud[0].by === 'eno' && aud[0].pid === j.pid && aud[0].price === 64, 'a) audit sale');
  ok(d.meta.lastWriter === 'eno-sale-entry' && d.meta.seedVer === seedRoom.meta.seedVer, 'a) meta lastWriter, seedVer untouched', JSON.stringify(d.meta));
  keepersSame(d, 'a) keepers still 48 / $512');
  ok(JSON.stringify(d.taxi || null) === JSON.stringify(seedRoom.taxi || null) && JSON.stringify(d.hat || null) === JSON.stringify(seedRoom.hat || null), 'a) taxi and hat untouched');
}

/* b) fuzzy team and player, recorded */
reset();
{
  const cases = [
    ['Witt $64 to sis n son', witt, 'Sisolak & Son', 64],
    ['Jose Berrios $8 to Sis & Son', berrios, 'Sisolak & Son', 8],
    ['Pablo Lopez $5 to Xpres', lopez, 'Xpress', 5],
    ['Vladimir Guerrero $7 to express', guerrero, 'Xpress', 7]
  ];
  let bad = '';
  for(const [say, p, team, price] of cases){
    const r = sale(say, ['--json']);
    const j = r.status === 0 ? JSON.parse(r.stdout) : {};
    if(!(r.status === 0 && j.pid === p.id && j.team === team && j.price === price)) bad += `${say} -> ${r.status} ${r.stdout} ${r.stderr}\n`;
  }
  const d = read();
  ok(!bad && d.picks[witt.id].name === 'Bobby Witt Jr.' && d.picks[lopez.id].team === 'Xpress' && d.picks[guerrero.id].name === 'Vladimir Guerrero Jr.', 'b) fuzzy team and player sales land on canonical names', bad.trim());
  keepersSame(d, 'b) keepers untouched');
}

/* c) unmatched writes nothing */
reset();
{
  const before = fs.readFileSync(file);
  const team = sale('Witt $5 to NotATeamZZ');
  const afterTeam = fs.readFileSync(file);
  const player = sale('Zzqwerty Plugh $5 to Money');
  const afterPlayer = fs.readFileSync(file);
  ok(team.status === 2 && /FLAG:/.test(team.stdout) && /unmatched team/i.test(team.stdout), 'c) unmatched team flags', team.stdout);
  ok(player.status === 2 && /FLAG:/.test(player.stdout) && /unmatched player/i.test(player.stdout), 'c) unmatched player flags', player.stdout);
  ok(before.equals(afterTeam) && before.equals(afterPlayer), 'c) room file byte-identical after both flags');
}

/* d) ambiguous shared last name */
reset();
{
  const by = {};
  for(const p of seed.players){
    const last = normName(p.name).split(' ').pop();
    (by[last] ||= []).push(p);
  }
  const last = Object.keys(by).find(l => l.length >= 4 && by[l].filter(p => !taken0.has(String(p.id))).length >= 2);
  const before = fs.readFileSync(file);
  const r = sale(`${last} $4 to Dealers`);
  const mentioned = by[last].filter(p => r.stdout.includes(p.name));
  ok(r.status === 2 && /FLAG:/.test(r.stdout) && /ambiguous player/i.test(r.stdout) && mentioned.length >= 2, `d) ambiguous "${last}" lists candidates`, r.stdout);
  ok(before.equals(fs.readFileSync(file)), 'd) ambiguous write nothing');
}

/* e) already sold keeper */
reset();
{
  const keeper = Object.values(seedRoom.picks).find(k => k.keeper);
  const poolP = seed.players.find(p => String(p.id) === String(keeper.pid));
  const before = fs.readFileSync(file);
  const r = sale(`${poolP.name} $9 to Dealers`);
  ok(r.status === 2 && r.stdout.includes(`already sold to ${keeper.team} for $${keeper.price}`), 'e) keeper already sold flags', r.stdout);
  ok(before.equals(fs.readFileSync(file)), 'e) keeper row not overwritten');
}

/* f) --add sale */
reset();
{
  const pid = draftPid('Jon Doe', 'BAL');
  const r = sale('Jon Doe $3 to Money', ['--add', '--org', 'BAL', '--pos', 'SS', '--json']);
  const j = r.status === 0 ? JSON.parse(r.stdout) : {};
  const d = read();
  const add = d.poolAdds && d.poolAdds[pid];
  const acts = Object.values(d.audit || {}).map(a => a.action).sort().join(',');
  ok(r.status === 0 && j.pid === pid && j.team === 'Money Bags' && j.price === 3, 'f) add+sale json', r.stdout + r.stderr);
  ok(add && add.draftDayAdd === true && add.id === pid && add.team === 'BAL' && add.kind === 'H' && add.elig === 'SS' && add.val === 0 && add.AB === 0 && add.HR === 0, 'f) poolAdds draftDayAdd', JSON.stringify(add));
  ok(d.picks[pid] && d.picks[pid].pid === pid && d.picks[pid].price === 3 && d.picks[pid].keeper === false, 'f) sale references the new pid');
  ok(acts === 'add,sale', 'f) audit has add and sale', acts);
  const again = sale('Jon Doe $4 to Dealers', ['--add', '--org', 'BAL', '--pos', 'SS']);
  const d2 = read();
  ok(again.status === 2 && /already in the pool as Jon Doe/.test(again.stdout) && d2.picks[pid].price === 3 && !d2.picks[pid + 'x'], 'f) second add flags and does not rewrite', again.stdout);
  keepersSame(d2, 'f) keepers untouched');
}

/* j) no budget / roster cap */
reset();
{
  const r = sale('Bobby Witt Jr. $999 to Dealers', ['--json']);
  const d = read();
  const pick = Object.values(d.picks || {}).find(k => k.name === 'Bobby Witt Jr.' && !k.keeper);
  ok(r.status === 0 && pick && pick.price === 999 && pick.team === 'Dealers', 'j) $999 sale is recorded', r.stdout || r.stderr);
  keepersSame(d, 'j) keepers untouched');
}

/* g) undo only the last sale */
reset();
{
  const s1 = sale('Pablo López $10 to Dealers', ['--json']);
  const s2 = sale('José Berríos $11 to Xpress', ['--json']);
  const p1 = JSON.parse(s1.stdout).pid, p2 = JSON.parse(s2.stdout).pid;
  const u1 = run(['undo', ...base]);
  let d = read();
  ok(u1.status === 0 && d.picks[p1] && d.picks[p1].price === 10 && !d.picks[p2], 'g) first undo removes only the second sale', u1.stdout);
  keepersSame(d, 'g) keepers after first undo');
  const u2 = run(['undo', ...base]);
  d = read();
  ok(u2.status === 0 && !d.picks[p1] && !d.picks[p2], 'g) second undo removes the first sale');
  keepersSame(d, 'g) keepers after second undo');
  const u3 = run(['undo', ...base]);
  ok(u3.status === 2 && /FLAG: nothing to undo/.test(u3.stdout), 'g) third undo flags', u3.stdout);
  keepersSame(read(), 'g) keepers never removed');
}

/* h) log prints every action, newest last */
reset();
{
  sale('Bobby Witt Jr. $15 to Dealers');
  const add = run(['add', ...base, '--name', 'Jon Doe', '--org', 'BAL', '--pos', 'SS']);
  const undo = run(['undo', ...base]);
  const log = run(['log', ...base, '--n', '20']);
  const d = read();
  const acts = Object.values(d.audit || {}).map(a => a.action);
  const lines = log.stdout.trim().split('\n').filter(Boolean);
  ok(add.status === 0 && undo.status === 0 && log.status === 0, 'h) add, undo and log exit 0', add.stderr || log.stderr);
  ok(acts.includes('sale') && acts.includes('add') && acts.includes('undo'), 'h) audit has sale, add and undo', acts.join(','));
  ok(lines.some(l => l.startsWith('sale ')) && lines.some(l => l.startsWith('add ')) && lines.at(-1).startsWith('undo '), 'h) log prints them newest last', lines.join(' || '));
  ok(/draft-day add|stays in the pool/.test(undo.stdout) === false, 'h) a normal undo does not claim a pool add stays');
}

/* draft-day add stays after its sale is undone */
reset();
{
  const pid = draftPid('Jon Doe', 'BAL');
  sale('Jon Doe $3 to Money', ['--add', '--org', 'bal', '--pos', 'SS']);
  const u = run(['undo', ...base]);
  const d = read();
  ok(u.status === 0 && /stays in the pool/.test(u.stdout) && d.poolAdds[pid].draftDayAdd === true && !d.picks[pid], 'undo of an added player keeps the pool row', u.stdout);
}

/* i) official room and missing --room. --official is never passed. */
{
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'sale-off-'));
  const off = run(['sale', '--room', OFFICIAL_ROOM, '--mock-dir', empty, '--say', 'Witt $1 to Money']);
  ok(off.status === 64 && /official/i.test(off.stderr) && /Nothing was read or written/i.test(off.stderr), 'i) official room without --official exits 64', off.stderr);
  ok(fs.readdirSync(empty).length === 0, 'i) official refusal created no file');
  const missing = run(['sale', '--say', 'Witt $1 to Money']);
  ok(missing.status === 64 && /--room/.test(missing.stderr), 'i) missing --room exits 64', missing.stderr);
  ok(!/OFFICIAL ROOM warning/.test(off.stdout + off.stderr), 'i) --official path was not taken');
}

/* k) Firebase, mock room only */
async function firebaseLeg(){
  ok(MOCK !== OFFICIAL_ROOM && MOCK.startsWith('cthl-2027-mock-'), 'k) room id is the mock, not the official room');
  const url = roomUrl(MOCK);
  if(url.includes(OFFICIAL_ROOM) || !url.includes(MOCK)){
    ok(false, 'k) refusing to call a non-mock url', url);
    return;
  }
  const clean = JSON.parse(JSON.stringify(seedRoom));
  clean.meta = Object.assign({}, clean.meta || {}, {seedVer:'2027-actuals.19', lastWriter:'mock-seed', t:Date.now()});
  delete clean.poolAdds; delete clean.audit;
  let connected = false;
  const net = e => /ENOTFOUND|ECONN|EAI_|fetch failed|timeout|aborted|network|ETIMEDOUT|socket/i.test(String(e && (e.message || e)));
  try {
    const probe = await fetch(url, {signal: AbortSignal.timeout(12000)});
    if(!probe.ok) throw new Error('HTTP ' + probe.status + ' ' + await probe.text());
    connected = true;
    const put = await fetch(url + '?print=silent', {method:'PUT', body:JSON.stringify(clean), signal:AbortSignal.timeout(20000)});
    if(!put.ok) throw new Error('PUT HTTP ' + put.status + ' ' + await put.text());
    const s1 = run(['sale', '--room', MOCK, '--say', 'Witt $64 to Sis n Son', '--json']);
    if(s1.status !== 0 && net(s1.stderr)) throw new Error(s1.stderr);
    ok(s1.status === 0, 'k) firebase sale', s1.stderr || s1.stdout);
    const after = await getRoom(MOCK);
    const wittPick = Object.values(after.picks || {}).find(k => k.name === 'Bobby Witt Jr.' && !k.keeper);
    ok(wittPick && wittPick.team === 'Sisolak & Son' && wittPick.price === 64 && wittPick.keeper === false, 'k) sale read back', JSON.stringify(wittPick));
    ok(after.meta && after.meta.lastWriter === 'eno-sale-entry' && after.meta.seedVer === '2027-actuals.19', 'k) lastWriter set, seedVer kept', JSON.stringify(after.meta));
    ok(keeperN(after) === 48 && keeperDollars(after) === 512, 'k) keepers 48 / $512 after sale');
    const s2 = run(['sale', '--room', MOCK, '--say', 'Jon Doe $3 to Money', '--add', '--org', 'BAL', '--pos', 'SS', '--json']);
    if(s2.status !== 0 && net(s2.stderr)) throw new Error(s2.stderr);
    const pid = draftPid('Jon Doe', 'BAL');
    const mid = await getRoom(MOCK);
    const acts = Object.values(mid.audit || {}).map(a => a.action);
    ok(s2.status === 0 && mid.poolAdds && mid.poolAdds[pid] && mid.poolAdds[pid].draftDayAdd === true && mid.picks[pid] && mid.picks[pid].price === 3, 'k) add+sale read back', s2.stdout || s2.stderr);
    ok(acts.includes('add') && acts.includes('sale'), 'k) firebase audit has add and sale', acts.join(','));
    const u1 = run(['undo', '--room', MOCK]);
    const u2 = run(['undo', '--room', MOCK]);
    const end = await getRoom(MOCK);
    ok(u1.status === 0 && /stays in the pool/.test(u1.stdout) && u2.status === 0, 'k) two undos', u1.stdout + u2.stdout);
    ok(end.poolAdds && end.poolAdds[pid] && end.poolAdds[pid].draftDayAdd === true && !end.picks[pid] && !Object.values(end.picks || {}).some(k => k.name === 'Bobby Witt Jr.' && !k.keeper), 'k) sales gone, draft-day add stays');
    ok(keeperN(end) === 48 && keeperDollars(end) === 512, 'k) keepers intact after undo');
  } catch(e) {
    if(!connected || net(e)) console.log('SKIP  firebase leg: ' + String(e.message || e).split('\n')[0]);
    else ok(false, 'k) firebase leg', e.stack || e.message);
  } finally {
    if(connected){
      try {
        const resetPut = await fetch(url + '?print=silent', {method:'PUT', body:JSON.stringify(clean), signal:AbortSignal.timeout(20000)});
        const back = resetPut.ok ? await getRoom(MOCK) : null;
        ok(resetPut.ok && back && back.meta && back.meta.lastWriter === 'mock-seed' && back.meta.seedVer === '2027-actuals.19'
          && keeperN(back) === 48 && !back.poolAdds && !back.audit, 'k) mock room left as the clean seed', resetPut.ok ? JSON.stringify(back && back.meta) : 'PUT failed');
      } catch(e) {
        ok(false, 'k) reset mock room', e.message);
      }
    }
  }
}

await firebaseLeg();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
