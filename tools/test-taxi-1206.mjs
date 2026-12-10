#!/usr/bin/env node
// build-1206 stage 3 (2026-12-06): taxi order, Future Stars, $0 taxi phase,
// pick banner, Taxi Picks grid, DRAFT badge, Topps texture.
// Headless Chrome, ?room=local, Firebase failed as offline.
//   node tools/test-taxi-1206.mjs
import { spawn, spawnSync, execFileSync } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const ORDER = ['Xpress','Sweathogs','Never Catch Up','Dealers','Domers','Birdland','Sisolak & Son','BozOs','Fruitdaloom','Money Bags'];
const TEAMS = ['Xpress','Fruitdaloom','Money Bags','Domers','Sisolak & Son','Sweathogs','Never Catch Up','Birdland','BozOs','Dealers'];
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP_VER = (html.match(/const APP_VER = '([^']+)'/) || [])[1];
ok(APP_VER === '2026.12.09-1', `APP_VER ${APP_VER}`);   // 12/09 build-1209: build stamp
ok(html.includes('topps-cardboard-texture-2026-12-03.webp?v=') && html.includes("APP_VER"), 'texture URL is set with ?v=APP_VER');
ok(!html.includes("['taxi','Taxi Draft']") && html.includes("['futures','Future Stars']") && html.includes("['taxipicks','Taxi Picks']"),
  "NAVS has Future Stars and Taxi Picks, no Taxi Draft");
ok(!/toggleProspectOnly|poolProspectOnly/.test(html) && !/>★ Top Prospects</.test(html), 'no Top Prospects button or filter');
ok(!/function taxiOrder\(\)\{[^}]*\.reverse\(/.test(html), 'taxiOrder() does not call .reverse()');
ok(fs.existsSync(path.join(ROOT, 'data/topps-cardboard-texture-2026-12-03.webp')), 'cardboard texture is in data/');
ok(fs.existsSync(path.join(ROOT, 'data/prospects-2027.js')), 'data/prospects-2027.js exists');

const seedNow = new Function(fs.readFileSync(path.join(ROOT, 'data/seed-2027.js'), 'utf8') + '\nreturn SEED2026;')();
const seedOld = new Function(execFileSync('git', ['show', 'c6cf6a7:data/seed-2027.js'], { cwd: ROOT, encoding: 'utf8' }) + '\nreturn SEED2026;')();
ok(same(seedNow.settings.taxiOrder, ORDER), 'SEED settings.taxiOrder is the baked order', JSON.stringify(seedNow.settings.taxiOrder));
ok(same(seedNow.settings.teams, TEAMS), 'SEED settings.teams display order is unchanged');
ok(same(seedNow.picks, seedOld.picks), 'SEED picks match c6cf6a7');
const kd = spawnSync('git', ['diff', '--quiet', 'c6cf6a7', '--', 'data/keepers-2027.js'], { cwd: ROOT });
ok(kd.status === 0, 'data/keepers-2027.js matches c6cf6a7', `git status ${kd.status}`);

const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f)){ r.writeHead(404); r.end(); return; }
  const ctype = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : 'text/html';
  r.writeHead(200, { 'content-type': ctype }); r.end(fs.readFileSync(f));
}).listen(0);
const PORT = 9800 + Math.floor(Math.random() * 40);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/taxi-1206-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
let pages; for(let i = 0; i < 60; i++){ try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){} await sleep(200); }
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0; const pend = {}; let errs = [];
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', m => { const d = JSON.parse(m);
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log ' + d.params.entry.text);
  if(d.method === 'Fetch.requestPaused'){
    if(/firebaseio\.com/.test(d.params.request.url)) send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'InternetDisconnected' });
    else send('Fetch.continueRequest', { requestId: d.params.requestId });
  }
});
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result.result.value; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
await sleep(1500);
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL===''`), 'app loads (room=local)');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));

const ord = await ev(`(()=>{
  window.alert = m => { (window.__alerts = window.__alerts || []).push(String(m)); };
  window.confirm = () => false;
  const nav = NAVS.map(x => x[0]);
  const buttons = [...document.querySelectorAll('button')].map(b => b.textContent.trim());
  const saved = S.settings.taxiOrder;
  S.settings.taxiOrder = null;
  const fb = taxiOrder();
  S.settings.taxiOrder = saved;
  return {
    seed: SEED2026.settings.taxiOrder,
    defaults: DEFAULTS.taxiOrder,
    settings: S.settings.taxiOrder,
    live: taxiOrder(),
    teams: S.settings.teams,
    fb0: fb[0], fbN: fb.length,
    slots: [0,9,10,49].map(taxiSlotAt),
    nav, buttons,
    hasTaxi: nav.includes('taxi'),
    banHidden: document.getElementById('taxiBanner').hidden,
    src: taxiOrder.toString()
  };
})()`);
ok(same(ord.seed, ORDER) && same(ord.defaults, ORDER) && same(ord.settings, ORDER) && same(ord.live, ORDER),
  'taxiOrder array matches in SEED, DEFAULTS, settings, and taxiOrder()', JSON.stringify(ord.live));
ok(same(ord.teams, TEAMS), 'display team order is unchanged', JSON.stringify(ord.teams));
ok(ord.fb0 === 'Xpress' && ord.fbN === 10, 'missing taxiOrder falls back to the constant');
ok(!ord.src.includes('.reverse('), 'live taxiOrder source has no .reverse()');
ok(!ord.hasTaxi && ord.nav.includes('futures') && ord.nav.includes('taxipicks'), 'NAVS keys', ord.nav.join(','));
ok(!ord.buttons.some(t => /Top Prospects/.test(t)), 'no Top Prospects button', ord.buttons.filter(t => /Prospect|Taxi|Future/.test(t)).join(' | '));
const s0 = ord.slots[0], s9 = ord.slots[1], s10 = ord.slots[2], s49 = ord.slots[3];
ok(s0.pick === 251 && s0.team === 'Xpress' && s0.round === 1, 'pick 251 is Xpress', JSON.stringify(s0));
ok(s9.pick === 260 && s9.team === 'Money Bags' && s9.round === 1, 'pick 260 is Money Bags', JSON.stringify(s9));
ok(s10.pick === 261 && s10.team === 'Xpress' && s10.round === 2, 'pick 261 is Xpress again (no snake)', JSON.stringify(s10));
ok(s49.pick === 300 && s49.team === 'Money Bags' && s49.round === 5, 'pick 300 is Money Bags', JSON.stringify(s49));
ok(ord.banHidden, 'banner is hidden before 250 salaried players');

const fs0 = await ev(`(()=>{
  show('futures');
  const host = document.getElementById('fsGrid');
  const cards = [...host.querySelectorAll('.fscard')];
  const ids = cards.map(c => c.dataset.id);
  const drafted = ids.filter(id => S.players.find(p => p.id === id).pick);
  const proj = !!host.querySelector('table, th, .cb-grid');
  const dollars = (host.textContent.match(/\\$[0-9]/g) || []).slice(0, 4);
  const perry = S.players.find(p => p.name === 'Nolan Perry');
  const lackey = S.players.find(p => p.name === 'Vahn Lackey');
  const pc = perry && host.querySelector('[data-id="'+perry.id+'"]');
  const lc = lackey && host.querySelector('[data-id="'+lackey.id+'"]');
  const etas = cards.slice(0, 6).map(c => { const t = c.textContent; const m = t.match(/ETA\\s+(\\d{4})/); return m ? +m[1] : 9999; });
  const etaSorted = etas.every((n, i) => i === 0 || n >= etas[i-1]);
  return {
    n: cards.length, drafted: drafted.length, proj, dollars,
    active: document.getElementById('view-futures').classList.contains('active'),
    perry: pc ? pc.textContent : '',
    lackey: lc ? lc.textContent : '',
    perryMeta: perry && PROSPECTS2027[perry.id],
    lackeyMeta: lackey && PROSPECTS2027[lackey.id],
    etaSorted
  };
})()`);
ok(fs0.active && fs0.n > 0 && fs0.drafted === 0 && !fs0.proj, `Future Stars shows ${fs0.n} undrafted cards and no projection table`, JSON.stringify({ n: fs0.n, drafted: fs0.drafted, proj: fs0.proj }));
ok(fs0.etaSorted, 'Future Stars cards start in ETA order', JSON.stringify(fs0));
ok(fs0.perryMeta && fs0.perryMeta.on40 === 'Y' && !fs0.perryMeta.rule5 && /On 40-man Yes/.test(fs0.perry) && !/Rule 5/.test(fs0.perry),
  'Nolan Perry is On 40-man Yes with Rule 5 blank', fs0.perry.slice(0, 180));
ok(fs0.lackeyMeta && fs0.lackeyMeta.on40 === '' && !/On 40-man/.test(fs0.lackey),
  'an unmatched player shows no On 40-man badge', (fs0.lackey || '').slice(0, 120));

const phase = await ev(`(()=>{
  const fs = new Set(Object.keys(CARDS.f).filter(id => CARDS.f[id] === 'f'));
  const pool = S.players.filter(p => !p.pick && !fs.has(p.id));
  const by = {};
  S.settings.teams.forEach(t => { by[t] = S.picks.filter(k => k.team === t && !k.taxi).length; });
  let i = 0;
  while(salariedCount() < 250){
    let placed = false;
    for(const t of S.settings.teams){
      if(salariedCount() >= 250) break;
      if(by[t] >= 25) continue;
      const p = pool[i++];
      if(!p) return { err: 'ran out of fillers', n: salariedCount() };
      p.pick = { team: t, price: 1, keeper: false, taxi: false };
      S.picks.push({ pid: p.id, name: p.name, team: t, price: 1, keeper: false, taxi: false, t: 1 });
      by[t]++; placed = true;
    }
    if(!placed) return { err: 'no team had a slot', n: salariedCount(), by };
  }
  renderAll();
  const target = S.players.find(p => CARDS.f[p.id] === 'f' && !p.pick && WRITEUPS2027[p.id] && WRITEUPS2027[p.id].text);
  const before = target && document.getElementById('fsGrid').querySelector('[data-id="'+target.id+'"]');
  openPick(target.id);
  const assign = document.getElementById('dlgTaxiAssign');
  const price = document.getElementById('dlgPriceWrap');
  const team = document.getElementById('dlgTeamWrap');
  const bud = document.getElementById('dlgBud');
  const max = document.getElementById('dlgMax');
  const btn = document.getElementById('dlgConfirmBtn');
  return {
    n: salariedCount(), on: taxiPhaseOn(),
    id: target.id, name: target.name, onBoard: !!before,
    price: price.style.display, team: team.style.display,
    bud: bud.textContent, max: max.style.display,
    assign: assign.textContent, assignHidden: assign.hidden,
    btn: btn.textContent, ban: document.getElementById('taxiBanner').innerText,
    cells: document.querySelectorAll('#taxiPickGrid td[data-pick]').length,
    onPick: (document.querySelector('#taxiPickGrid td.on') || { getAttribute(){ return ''; } }).getAttribute('data-pick')
  };
})()`);
ok(!phase.err && phase.n === 250 && phase.on && phase.onBoard, 'taxi phase turns on at 250 salaried, Future Stars target still on the board', JSON.stringify(phase.err || { n: phase.n, name: phase.name }));
ok(phase.price === 'none' && phase.team === 'none' && phase.bud === '' && phase.max === 'none',
  'after 250 the card hides price, team picker, budget, and max bid', JSON.stringify({ price: phase.price, team: phase.team, bud: phase.bud, max: phase.max }));
ok(/Pick 251/.test(phase.assign) && /Xpress/.test(phase.assign) && /\$0/.test(phase.assign) && phase.btn === 'Assign $0' && !phase.assignHidden,
  '$0 assignment is only the clock line and the Assign button', phase.assign + ' / ' + phase.btn);
ok(/251/.test(phase.ban) && /Xpress/.test(phase.ban) && /Sweathogs/.test(phase.ban) && !/\$/.test(phase.ban),
  'banner shows pick 251, Xpress on the clock, Sweathogs next, no dollar', phase.ban.replace(/\n/g, ' '));
ok(phase.cells === 50 && phase.onPick === '251', 'Taxi Picks has 50 cells and highlights 251', String(phase.onPick) + ' cells ' + phase.cells);

const one = await ev(`(()=>{
  const name = dlgPlayer.name, id = dlgPlayer.id;
  confirmTaxiPick();
  const grid = document.querySelector('#fsGrid');
  const cell = document.querySelector('#taxiPickGrid td[data-pick="251"]');
  const ban = document.getElementById('taxiBanner').innerText.replace(/\\s+/g, ' ');
  return {
    name, id,
    gone: !grid.querySelector('[data-id="'+id+'"]'),
    cell: cell.textContent, cellDollar: cell.textContent.includes('$'),
    ban, banDollar: document.getElementById('taxiBanner').textContent.includes('$'),
    gridDollar: document.getElementById('taxiPickGrid').textContent.includes('$'),
    alerts: window.__alerts || []
  };
})()`);
ok(one.gone && one.cell.includes(one.name) && one.cell.includes('251') && !one.cellDollar && !one.gridDollar,
  'confirm puts the player on pick 251 and off Future Stars, grid has no $', one.cell);
ok(/252/.test(one.ban) && /Sweathogs/.test(one.ban) && /Never Catch Up/.test(one.ban) && !one.banDollar,
  'after 251 the banner is pick 252, Sweathogs, next Never Catch Up', one.ban);
ok(one.alerts.length === 0, 'no alert on the taxi assign', one.alerts.join(' | '));

const undone = await ev(`(()=>{
  let n = 0; const prev = window.save;
  window.save = function(){ n++; return prev.apply(this, arguments); };
  undoLastTaxi();
  window.save = prev;
  return { n };
})()`);
// The id is recovered from the page, not from the empty string above.
const back = await ev(`(()=>{
  const id = ${JSON.stringify(one.id)};
  const grid = document.getElementById('fsGrid');
  const cell = document.querySelector('#taxiPickGrid td[data-pick="251"]');
  const ban = document.getElementById('taxiBanner').innerText.replace(/\\s+/g, ' ');
  return { back: !!grid.querySelector('[data-id="'+id+'"]'), cell: cell.textContent.trim(), ban };
})()`);
ok(undone.n >= 1, 'undo calls save()', String(undone.n));
ok(back.back && !back.cell.includes(one.name) && /251/.test(back.ban) && /Xpress/.test(back.ban),
  'undo restores the Future Stars card, clears pick 251, and returns the clock to Xpress', JSON.stringify(back));

const run = await ev(`(()=>{
  const taken = [];
  const take = () => {
    const card = document.querySelector('#fsGrid .fscard');
    const pid = card.dataset.id;
    const p = S.players.find(x => x.id === pid);
    openPick(pid); confirmTaxiPick();
    return p.name;
  };
  for(let i = 0; i < 9; i++) taken.push(take());
  const mid = {
    pick: document.getElementById('taxiBanPick').textContent,
    round: document.getElementById('taxiBanRound').textContent,
    team: document.getElementById('taxiBanTeam').textContent,
    next: document.getElementById('taxiBanNext').textContent,
    on: (document.querySelector('#taxiPickGrid td.on') || { getAttribute(){ return ''; } }).getAttribute('data-pick')
  };
  taken.push(take());
  const after = {
    pick: document.getElementById('taxiBanPick').textContent,
    round: document.getElementById('taxiBanRound').textContent,
    team: document.getElementById('taxiBanTeam').textContent,
    next: document.getElementById('taxiBanNext').textContent,
    c260: document.querySelector('#taxiPickGrid td[data-pick="260"]').textContent,
    c251: document.querySelector('#taxiPickGrid td[data-pick="251"]').textContent
  };
  undoLastTaxi();
  const undone = {
    pick: document.getElementById('taxiBanPick').textContent,
    team: document.getElementById('taxiBanTeam').textContent,
    c260: document.querySelector('#taxiPickGrid td[data-pick="260"]').textContent,
    c251: document.querySelector('#taxiPickGrid td[data-pick="251"]').textContent,
    cells: document.querySelectorAll('#taxiPickGrid td[data-pick]').length,
    on: (document.querySelector('#taxiPickGrid td.on') || { getAttribute(){ return ''; } }).getAttribute('data-pick')
  };
  return { taken, mid, after, undone, alerts: window.__alerts || [] };
})()`);
ok(run.mid.pick === '260' && run.mid.round === '1' && run.mid.team === 'Money Bags' && run.mid.next === 'Xpress' && run.mid.on === '260',
  'after nine taxi picks the clock is 260 Money Bags and next is Xpress', JSON.stringify(run.mid));
ok(run.after.pick === '261' && run.after.round === '2' && run.after.team === 'Xpress' && run.after.next === 'Sweathogs' && run.after.c260.includes(run.taken[9]),
  'the next assign is round 2, pick 261, Xpress, next Sweathogs', JSON.stringify(run.after));
ok(run.undone.pick === '260' && run.undone.team === 'Money Bags' && run.undone.c251.includes(run.taken[0]) && !run.undone.c260.includes(run.taken[9]) && run.undone.cells === 50 && run.undone.on === '260',
  'undo clears pick 260, leaves pick 251 filled, and highlights 260', JSON.stringify(run.undone));
ok(run.alerts.length === 0, 'no alerts across the taxi run', run.alerts.join(' | '));

const draft = await ev(`(()=>{
  const id = Object.keys(WRITEUPS2027).find(k => WRITEUPS2027[k] && WRITEUPS2027[k].text && S.players.some(p => p.id === k && CARDS.f[p.id] === 'f' && !p.pick));
  const wu = WRITEUPS2027[id];
  const was = wu.approved_by;
  wu.approved_by = null;
  renderFutureStars();
  const p = S.players.find(x => x.id === id);
  cardBack(p);
  const fs = document.querySelector('#fsGrid [data-id="'+id+'"] .fs-draft');
  const cb = document.getElementById('cbDraft');
  const shown = { fs: fs && fs.textContent, fsHidden: fs ? fs.hidden : null, cb: cb.textContent, cbHidden: cb.hidden };
  wu.approved_by = 'Eno';
  renderFutureStars();
  cardBack(p);
  const fs2 = document.querySelector('#fsGrid [data-id="'+id+'"] .fs-draft');
  const hidden = { fs: !!fs2, cbHidden: document.getElementById('cbDraft').hidden, was };
  wu.approved_by = was;
  renderFutureStars();
  return { id, name: p.name, shown, hidden };
})()`);
ok(draft.shown.fs === 'DRAFT' && draft.shown.fsHidden === false && draft.shown.cb === 'DRAFT' && draft.shown.cbHidden === false,
  'DRAFT badge shows when approved_by is null', JSON.stringify(draft.shown));
ok(draft.hidden.fs === false && draft.hidden.cbHidden === true,
  'DRAFT badge is hidden for an Eno-approved write-up', JSON.stringify(draft.hidden));

const tex = await ev(`(()=>{
  const v = getComputedStyle(document.documentElement).getPropertyValue('--card-tex');
  const hit = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('topps-cardboard-texture'));
  return { v, hit };
})()`);
ok(tex.v.includes('topps-cardboard-texture-2026-12-03.webp') && tex.v.includes(APP_VER) && tex.hit.some(u => u.includes('v=' + APP_VER)),
  'the page requests the texture with ?v=APP_VER', JSON.stringify(tex));
ok(errs.length === 0, '0 console errors after the taxi checks', errs.slice(0, 4).join(' | '));

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
