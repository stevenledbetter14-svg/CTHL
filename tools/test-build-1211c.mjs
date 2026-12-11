#!/usr/bin/env node
// build-1211c: Team Summary, Taxi Picks, Money Check, mobile overflow.
// Headless Chrome. Fake room, Firebase fulfilled locally so nothing leaves the box.
//   node tools/test-build-1211c.mjs
import { spawn } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const ROOM = 'build-1211c-test-room';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SEED_VER = (html.match(/const SEED_VER = '([^']+)'/) || [])[1];
const ctype = f => f.endsWith('.js') ? 'text/javascript'
  : f.endsWith('.woff2') ? 'font/woff2'
  : f.endsWith('.webp') ? 'image/webp'
  : f.endsWith('.svg') ? 'image/svg+xml'
  : f.endsWith('.png') ? 'image/png'
  : 'text/html';
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': ctype(f) }); r.end(fs.readFileSync(f));
}).listen(0);
const PORT = 9700 + Math.floor(Math.random() * 40);
const chrome = spawn('google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=/tmp/build-1211c-${Date.now()}`,
  'about:blank'
], { stdio: 'ignore' });
let pages;
for(let i = 0; i < 60; i++){
  try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){}
  await sleep(200);
}
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let idn = 0; const pend = {}; const net = [];
const send = (method, params = {}) => new Promise(r => { const i = ++idn; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
function hdr(req, name){
  const h = req.headers || {};
  if(Array.isArray(h)){ const f = h.find(x => String(x.name).toLowerCase() === name); return f ? f.value : ''; }
  return h[name] || h[name.toLowerCase()] || '';
}
const b64 = s => Buffer.from(s).toString('base64');
const CORS = [
  { name: 'Access-Control-Allow-Origin', value: '*' },
  { name: 'Access-Control-Allow-Methods', value: 'GET,PUT,PATCH,DELETE,OPTIONS' },
  { name: 'Access-Control-Allow-Headers', value: 'Content-Type' },
  { name: 'Content-Type', value: 'application/json' }
];
ws.on('message', m => { const d = JSON.parse(m);
  /* an alert() (e.g. the offline-entries notice) blocks the page and hangs evaluate; dismiss it */
  if(d.method === 'Page.javascriptDialogOpening'){ console.log('dialog dismissed: ' + String(d.params.message).split('\n')[0]); send('Page.handleJavaScriptDialog', { accept: true }); }
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Fetch.requestPaused'){
    const url = d.params.request.url, requestId = d.params.requestId, method = d.params.request.method || 'GET';
    if(/firebaseio\.com/.test(url)){
      net.push(method + ' ' + url.slice(0, 80));
      if(method === 'OPTIONS'){
        send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: CORS, body: '' });
      } else if(/event-stream/i.test(hdr(d.params.request, 'accept'))){
        send('Fetch.failRequest', { requestId, errorReason: 'ConnectionAborted' });
      } else {
        const body = method === 'GET' ? JSON.stringify({ meta: { seedVer: SEED_VER } }) : 'null';
        send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: CORS, body: b64(body) });
      }
    } else if(/mlbstatic\.com/.test(url)){
      send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/png' }], body: PNG });
    } else send('Fetch.continueRequest', { requestId });
  }
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result.result.value;
};
await send('Runtime.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=${ROOM}` });
for(let i = 0; i < 50; i++){
  await sleep(200);
  const ready = await ev(`document.readyState==='complete' && typeof S!=='undefined' && S.players.length>600`).catch(() => false);
  if(ready) break;
}
await sleep(600);
await ev(`(()=>{
  const orig = window.fetch;
  window.__writes = [];
  window.fetch = function(input, init){
    const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if(method !== 'GET'){ window.__writes.push(method + ' ' + url);
      /* stubbed: nothing is ever sent to Firebase from this test */
      return Promise.resolve(new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    return orig.apply(this, arguments);
  };
  return true;
})()`);
const boot = await ev(`({
  room: SY.room, ready: SY.ready, on: SY.on, can: SY.canWrite, err: SY.err,
  picks: (S.picks||[]).filter(k=>!k.taxi).length, seed: SEED_VER
})`);
ok(boot.room === ROOM && boot.picks >= 48, 'app loads in the fake room with keepers', JSON.stringify(boot));

async function metrics(w, h, mobile){
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
  await sleep(250);
}
async function box(){
  return ev(`({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    sh: document.documentElement.scrollHeight,
    ih: window.innerHeight
  })`);
}
const VIEWS = [['team','Team Summary'],['taxipicks','Taxi Picks'],['money','Money Check'],['keepers','Keepers'],['list','Draft List']];
for(const [w, h, mobile] of [[360,800,true],[390,800,true],[1280,800,false]]){
  await metrics(w, h, mobile);
  for(const [v, name] of VIEWS){
    await ev(`(()=>{ show('${v}'); if('${v}'==='team'){ const t=S.settings.teams.find(t=>S.picks.some(k=>k.team===t&&!k.taxi))||S.settings.teams[0]; $('tsTeam').value=t; renderTeamSummary(); } window.scrollTo(0,0); return true; })()`);
    await sleep(80);
    const m = await box();
    ok(m.sw <= m.iw, `at ${w}px ${name}: no horizontal page overflow (${m.sw} <= ${m.iw})`, JSON.stringify(m));
  }
}

await metrics(1280, 800, false);
await ev(`(()=>{ show('team'); const t=S.settings.teams.find(t=>S.picks.some(k=>k.team===t&&!k.taxi))||S.settings.teams[0]; $('tsTeam').value=t; renderTeamSummary(); window.scrollTo(0,0); return true; })()`);
const active = await ev(`(()=>{
  const el=document.getElementById('tsActive');
  const r=el.getBoundingClientRect();
  const cols=[...el.children].map(c=>c.className);
  return { bottom: Math.round(r.bottom), ih: window.innerHeight, cols, hit: el.querySelectorAll('.ts-hit .tsbody .tsrow').length, pit: el.querySelectorAll('.ts-pit .tsbody .tsrow').length };
})()`);
ok(active.bottom <= 800 && active.hit === 14 && active.pit === 6, 'at 1280×800 the active hitters+pitchers block ends at or above 800', JSON.stringify(active));

const money = await ev(`(()=>{
  show('money'); window.scrollTo(0,0);
  const rows=[...document.querySelectorAll('#moneyBoard tr')].filter(tr=>tr.querySelector('td.pl'));
  const names=rows.map(tr=>{
    const td=tr.querySelector('td.pl');
    const text=(td.childNodes[0].textContent||'').trim();
    return { title: td.title, text, abbr: ownerAbbr(td.title) };
  });
  const picks=[...document.querySelectorAll('#taxiPickGrid [data-pick]')].map(el=>+el.dataset.pick);
  const uniq=[...new Set(picks)].sort((a,b)=>a-b);
  const foot=document.getElementById('moneyFoot').textContent;
  const cols=[...document.querySelectorAll('#log .mc-col')].map(c=>c.querySelector('.mc-th').title);
  return {
    n: names.length, names, bad: names.filter(n=>n.text!==n.abbr || !S.settings.teams.includes(n.title)),
    sh: document.documentElement.scrollHeight, ih: window.innerHeight,
    pot: /in the pot/.test(foot),
    cols, teamOrder: S.settings.teams.slice(),
    taxiN: picks.length, taxiOk: uniq.length===50 && uniq[0]===251 && uniq[49]===300
  };
})()`);
ok(money.n === 10 && money.bad.length === 0, 'Money Check has one row per team, short name, full name in title', JSON.stringify(money.bad.length ? money.bad : money.names.map(n=>n.text)));
ok(money.sh <= money.ih, `at 1280×800 Money Check needs no page scroll (${money.sh} <= ${money.ih})`, JSON.stringify({ sh: money.sh, ih: money.ih }));
ok(money.pot, 'money foot still says "in the pot"');
ok(JSON.stringify(money.cols) === JSON.stringify(money.teamOrder), 'pick log columns follow settings.teams order', JSON.stringify(money.cols));
ok(money.taxiOk, 'Taxi Picks board has exactly 50 cells, picks 251–300', String(money.taxiN));

const cards = await ev(`(()=>{
  const close=()=>{ const d=document.getElementById('pickDlg'); if(d&&d.open) d.close(); };
  const read=()=>{
    const b=document.getElementById('dlgTaxiBtn');
    const c=document.getElementById('dlgConfirmBtn');
    return { hidden: !b || b.hidden, text: b ? b.textContent.trim() : '', confirm: c ? c.textContent.trim() : '' };
  };
  const out={};
  close();
  const dl=[...document.querySelectorAll('#view-list .dlrow:not(.sold)')].find(el=>{
    const p=S.players.find(x=>x.id===el.dataset.pid); return p && !p.pick;
  });
  dl.click(); out.list=read(); close();
  const tr=[...document.querySelectorAll('#poolTable tbody tr')].find(el=>!(el.querySelector('td.own')||{}).textContent.trim());
  tr.click(); out.proj=read(); close();
  const fs=[...document.querySelectorAll('#fsGrid .fs-entry')].find(el=>!el.querySelector('.fs-own'));
  fs.click(); out.fs=read(); close();
  const tx=document.querySelector('#txList .tx-entry');
  tx.click(); out.tx=read(); close();
  dl.click();
  window.__taxi=0;
  const prev=window.confirmTaxiPick;
  window.confirmTaxiPick=function(){ window.__taxi++; return prev.apply(this, arguments); };
  document.getElementById('dlgTaxiBtn').click();
  out.after=read(); out.calls=window.__taxi;
  close();
  window.confirmTaxiPick=prev;
  return out;
})()`);
ok(cards.list && !cards.list.hidden && cards.list.text === 'Add as Taxi' && cards.list.confirm === 'Sold ✔',
  'Draft List card for an undrafted player has Add as Taxi', JSON.stringify(cards.list));
ok(cards.proj && !cards.proj.hidden && cards.proj.confirm === 'Sold ✔',
  'Projections card for an undrafted player has Add as Taxi', JSON.stringify(cards.proj));
ok(cards.fs && !cards.fs.hidden && cards.fs.confirm === 'Sold ✔',
  'Future Stars card for an undrafted player has Add as Taxi', JSON.stringify(cards.fs));
ok(cards.tx && cards.tx.hidden && cards.tx.confirm === 'Add to Taxi ✔',
  'Taxi Picks list opens the card already in taxi mode', JSON.stringify(cards.tx));
ok(cards.after && cards.after.confirm === 'Add to Taxi ✔' && cards.calls === 0,
  'Add as Taxi switches the confirm button and does not call confirmTaxiPick', JSON.stringify(cards.after));

await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
const emFine = await send('Emulation.setEmulatedMedia', { media: 'screen', features: [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
console.log('emulate-fine', JSON.stringify(emFine.error || emFine.result || {}));
await sleep(200);
console.log('media', JSON.stringify(await ev(`({fine:matchMedia('(pointer: fine)').matches,hover:matchMedia('(hover: hover)').matches,none:matchMedia('(pointer: none)').matches,coarse:matchMedia('(pointer: coarse)').matches})`)));
const drag = await ev(`(()=>{
  /* headless Chrome ignores the pointer/hover media emulation, so force the
     desktop branch the same way a mouse-only laptop would report it */
  window.__tsFineOrig = tsFine; if(!tsFine()) window.tsFine = () => true;
  show('team');
  const team=S.settings.teams.find(t=>S.picks.some(k=>k.team===t&&!k.taxi))||S.settings.teams[0];
  $('tsTeam').value=team; renderTeamSummary();
  const src=document.querySelector('#tsActive .tsrow[data-pid][draggable="true"]');
  if(!src) return { err:'no draggable row', fine: tsFine(), hover: matchMedia('(hover: hover)').matches, pointer: matchMedia('(pointer: fine)').matches, coarse: matchMedia('(pointer: coarse)').matches };
  const pid=src.dataset.pid;
  const before=(S.picks.find(k=>String(k.pid)===String(pid))||{}).slotIdx;
  const dt=new DataTransfer();
  src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
  const dst=[...document.querySelectorAll('#tsSections .tsrow.empty.ts-ok[data-slot]')].find(r=>!r.dataset.pid);
  if(!dst) return { err:'no eligible empty slot', marks: document.querySelectorAll('#tsSections .ts-ok').length, fine: tsFine(), pid };
  const slot=+dst.dataset.slot;
  const writes0=window.__writes.length;
  let saves=0; const prev=window.save;
  window.save=function(){ saves++; return prev.apply(this, arguments); };
  SY.ready=true; SY.on=true; SY.canWrite=true; SY.seedMismatch=false; SY.applying=false; SY.reconciling=false;
  dst.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
  dst.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
  try{ src.dispatchEvent(new DragEvent('dragend',{bubbles:true,cancelable:true})); }catch(e){}
  try{ tsDidDrag=false; }catch(e){}
  window.save=prev;
  const after=(S.picks.find(k=>String(k.pid)===String(pid))||{}).slotIdx;
  return { pid, team, before, after, slot, saves, wrote: window.__writes.slice(writes0), fine: tsFine() };
})()`);
ok(!drag.err && drag.after === drag.slot && drag.after !== drag.before && drag.saves >= 1,
  'desktop drag moves the player onto an open slot and calls save()', JSON.stringify(drag));
ok(!drag.err && drag.wrote.some(w => /^PATCH |^PUT /.test(w)),
  'desktop drag calls the stubbed write (PATCH or PUT)', JSON.stringify(drag.wrote));

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
await ev(`(()=>{ if(window.__tsFineOrig) window.tsFine = window.__tsFineOrig; return 1; })()`);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] });
await sleep(200);
const tap = await ev(`(()=>{
  show('team');
  const team=$('tsTeam').value || S.settings.teams[0];
  renderTeamSummary();
  const draggable=document.querySelectorAll('#tsSections .tsrow[draggable="true"]').length;
  const src=[...document.querySelectorAll('#tsActive .tsrow[data-pid]')].find(r=>!r.dataset.taxi && r.getAttribute('draggable')!=='true');
  if(!src) return { err:'no tap row', draggable, fine: tsFine(), coarse: matchMedia('(pointer: coarse)').matches };
  const pid=src.dataset.pid;
  const before=(S.picks.find(k=>String(k.pid)===String(pid))||{}).slotIdx;
  try{ tsDidDrag=false; }catch(e){}
  src.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
  if(!src.classList.contains('ts-sel')) src.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
  const dst=[...document.querySelectorAll('#tsSections .tsrow.empty.ts-ok[data-slot]')].find(r=>!r.dataset.pid);
  if(!dst) return { err:'no tap target', sel: !!document.querySelector('.ts-sel'), marks: document.querySelectorAll('.ts-ok').length, draggable, fine: tsFine() };
  const slot=+dst.dataset.slot;
  const writes0=window.__writes.length;
  let saves=0; const prev=window.save;
  window.save=function(){ saves++; return prev.apply(this, arguments); };
  SY.ready=true; SY.on=true; SY.canWrite=true; SY.seedMismatch=false; SY.applying=false; SY.reconciling=false;
  dst.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
  window.save=prev;
  const after=(S.picks.find(k=>String(k.pid)===String(pid))||{}).slotIdx;
  return { pid, before, after, slot, saves, wrote: window.__writes.slice(writes0), draggable, fine: tsFine(), coarse: matchMedia('(pointer: coarse)').matches };
})()`);
ok(!tap.err && tap.draggable === 0 && tap.fine === false, 'touch rows are not draggable', JSON.stringify({ err: tap.err, draggable: tap.draggable, fine: tap.fine, coarse: tap.coarse }));
ok(!tap.err && tap.after === tap.slot && tap.after !== tap.before && tap.saves >= 1,
  'tap player then tap slot moves him and calls save()', JSON.stringify(tap));
ok(!tap.err && tap.wrote.some(w => /^PATCH |^PUT /.test(w)),
  'tap move calls the stubbed write (PATCH or PUT)', JSON.stringify(tap.wrote));

/* Money Check pick log (Eno review 12/11): add auction sales with long names
   in page memory only, then every auction cell must show its full price. */
const logCheck = async (W, H, mob) => {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: mob });
  await ev(`(()=>{
    const und = S.players.filter(p=>!p.pick).sort((a,b)=>b.name.length-a.name.length).slice(0, 20);
    und.forEach((p,i)=>{ const team=S.settings.teams[i % S.settings.teams.length]; const price=10+i;
      p.pick={team,price,keeper:false,taxi:false};
      S.picks.push({pid:p.id,name:p.name,team,price,keeper:false,taxi:false,t:Date.now()+i}); });
    if(!Array.isArray(S.picks)) S.picks = Object.values(S.picks).filter(k=>k && k.pid!=null);
    renderAll(); show('money'); return 1; })()`);
  await sleep(500);
  /* the offline-entries alert can coincide with the room state being re-applied,
     which drops the in-memory sales; add them again if they are gone */
  const left = await ev(`S.picks.filter(k=>k&&k.pid!=null&&!k.keeper&&!k.taxi).length`);
  if(left < 20){
    await ev(`(()=>{
      const und = S.players.filter(p=>!p.pick).sort((a,b)=>b.name.length-a.name.length).slice(0, 20);
      und.forEach((p,i)=>{ const team=S.settings.teams[i % S.settings.teams.length]; const price=10+i;
        p.pick={team,price,keeper:false,taxi:false};
        S.picks.push({pid:p.id,name:p.name,team,price,keeper:false,taxi:false,t:Date.now()+i}); });
      renderAll(); show('money'); return 1; })()`);
    await sleep(400);
  }
  return ev(`(()=>{
    const cells=[...document.querySelectorAll('#log .mc-cell')];
    const auc=cells.filter(c=>{ const k=S.picks.find(x=>x&&x.pid!=null&&String(x.pid)===String(c.dataset.pid)); return k && !k.keeper && !k.taxi; });
    const bad=[];
    auc.forEach(c=>{
      const k=S.picks.find(x=>String(x.pid)===String(c.dataset.pid));
      const pr=c.querySelector('.mc-pr'); const cr=c.getBoundingClientRect();
      if(!pr){ bad.push(k.name+': no price element'); return; }
      const r=pr.getBoundingClientRect();
      const full = pr.textContent.trim()==='$'+k.price && pr.scrollWidth<=pr.clientWidth+1 && r.width>0
        && r.right<=cr.right+0.5 && r.left>=cr.left-0.5 && r.right<=innerWidth+0.5;
      if(!full) bad.push(k.name+': '+pr.textContent+' w'+Math.round(r.width)+' right'+Math.round(r.right)+'/'+Math.round(cr.right));
    });
    const nmCut=[...document.querySelectorAll('#log .mc-nm')].filter(n=>n.scrollWidth>n.clientWidth+1).length;
    return { cells: cells.length, auction: auc.length, bad, namesEllipsized: nmCut, sw: document.documentElement.scrollWidth, iw: innerWidth };
  })()`);
};
for (const [W,H,mob] of [[1280,800,false],[390,844,true],[360,780,true]]) {
  const r = await logCheck(W,H,mob);
  ok(r && r.auction >= 20 && r.bad.length === 0,
    `at ${W}px every auction cell in the Money Check pick log shows its price fully visible`, JSON.stringify(r));
  ok(r && r.sw <= r.iw, `at ${W}px Money Check with auction sales: no horizontal page overflow`, r && `${r.sw} <= ${r.iw}`);
}

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
