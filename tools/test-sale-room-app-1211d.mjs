#!/usr/bin/env node
// applyRemote merges /poolAdds. Headless, ?room=local, Firebase answered locally.
//   node tools/test-sale-room-app-1211d.mjs
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ctype = f => f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.svg') ? 'image/svg+xml' : 'text/html';

const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, {'content-type': ctype(f)});
  r.end(fs.readFileSync(f));
}).listen(0);

const PORT = 9600 + Math.floor(Math.random() * 200);
const chrome = spawn('google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/sale-app-1211d-${Date.now()}`, 'about:blank'
], {stdio:'ignore'});
let pages;
for(let i = 0; i < 60; i++){
  try { pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; } catch(e) {}
  await sleep(200);
}
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let idn = 0; const pend = {}; const errs = [];
const send = (method, params = {}) => new Promise(r => { const i = ++idn; pend[i] = r; ws.send(JSON.stringify({id:i, method, params})); });
const b64 = s => Buffer.from(s).toString('base64');
const CORS = [
  {name:'Access-Control-Allow-Origin', value:'*'},
  {name:'Access-Control-Allow-Methods', value:'GET,PUT,PATCH,DELETE,OPTIONS'},
  {name:'Access-Control-Allow-Headers', value:'Content-Type'},
  {name:'Content-Type', value:'application/json'}
];
ws.on('message', m => {
  const d = JSON.parse(m);
  if(d.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', {accept:true});
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log ' + d.params.entry.text);
  if(d.method === 'Fetch.requestPaused'){
    const url = d.params.request.url, requestId = d.params.requestId, method = d.params.request.method || 'GET';
    if(/firebaseio\.com/.test(url)){
      if(method === 'OPTIONS') send('Fetch.fulfillRequest', {requestId, responseCode:204, responseHeaders:CORS, body:''});
      else send('Fetch.fulfillRequest', {requestId, responseCode:200, responseHeaders:CORS, body:b64(method === 'GET' ? 'null' : 'null')});
    } else send('Fetch.continueRequest', {requestId});
  }
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', {expression:expr, returnByValue:true, awaitPromise:true});
  if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result.result.value;
};
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', {patterns:[{urlPattern:'*'}]});
await send('Page.navigate', {url:`http://127.0.0.1:${srv.address().port}/index.html?room=local`});
for(let i = 0; i < 50; i++){
  await sleep(200);
  if(await ev(`document.readyState==='complete' && typeof S!=='undefined' && S.players.length>600`).catch(() => false)) break;
}
await sleep(400);
await ev(`(()=>{
  const orig = window.fetch;
  window.fetch = function(input, init){
    const method = ((init && init.method) || 'GET').toUpperCase();
    if(method !== 'GET') return Promise.resolve(new Response('null', {status:200, headers:{'Content-Type':'application/json'}}));
    return orig.apply(this, arguments);
  };
  return true;
})()`);

ok(await ev(`typeof applyRemote==='function' && typeof S!=='undefined' && S.players.length>600`), 'app loaded, applyRemote callable');

const shown = await ev(`(()=>{
  S.players.push({id:'zzlocal1', name:'Local Scratch', team:'NYY', kind:'H', elig:'OF', val:0, pick:null, added:true});
  const pid = 'pddayguy1';
  const player = {id:pid, name:'Draft Day Guy', team:'BAL', kind:'H', elig:'SS/MI', val:0, added:true, draftDayAdd:true, addedT:1, AB:0, H:0, R:0, HR:0, RBI:0, SB:0};
  const sale = {pid:pid, name:'Draft Day Guy', team:'Dealers', price:7, keeper:false, taxi:false, t:1790000000001};
  applyRemote({meta:{seedVer:SEED_VER, lastWriter:'test', t:1}, picks:{[pid]:sale}, poolAdds:{[pid]:player}});
  const p = S.players.find(x => x.id === pid);
  const local = S.players.find(x => x.id === 'zzlocal1');
  show('money');
  const cell = [...document.querySelectorAll('#log .mc-cell')].find(el => (el.textContent || '').includes('Draft Day Guy'));
  show('team');
  $('tsTeam').value = 'Dealers';
  renderTeamSummary();
  const ts = ($('tsSections') && $('tsSections').textContent) || '';
  if(typeof poolSet === 'function') poolSet('mode', 'H');
  $('search').value = 'Draft Day Guy';
  if($('hideDrafted')) $('hideDrafted').checked = false;
  renderPool();
  const pool = ($('poolTable') && $('poolTable').textContent) || '';
  return {
    n: S.players.filter(x => x.id === pid).length,
    draft: !!(p && p.draftDayAdd),
    pick: p && p.pick,
    local: !!(local && local.added && !local.draftDayAdd),
    cell: cell ? cell.textContent : '',
    ts: ts.includes('Draft Day Guy'),
    pool: pool.includes('Draft Day Guy')
  };
})()`);
ok(shown.n === 1 && shown.draft === true, 'draft-day player is in the pool once', JSON.stringify(shown));
ok(shown.pick && shown.pick.team === 'Dealers' && shown.pick.price === 7 && shown.pick.keeper === false && shown.pick.taxi === false, 'p.pick rebuilt for the sale', JSON.stringify(shown.pick));
ok(shown.local, 'local addPlayer-style row survived the merge');
ok(/Draft Day Guy/.test(shown.cell) && /\$7/.test(shown.cell), 'Money Check pick log shows the sale', shown.cell);
ok(shown.ts, 'Team Summary shows the draft-day player');
ok(shown.pool, 'pool shows the draft-day player');

const gone = await ev(`(()=>{
  const pid = 'pddayguy1';
  const sale = {pid:pid, name:'Draft Day Guy', team:'Dealers', price:7, keeper:false, taxi:false, t:1790000000001};
  applyRemote({meta:{seedVer:SEED_VER}, picks:{[pid]:sale}});
  return {
    draft: S.players.some(x => x.id === pid || x.draftDayAdd),
    local: S.players.some(x => x.id === 'zzlocal1' && x.added && !x.draftDayAdd)
  };
})()`);
ok(gone.draft === false, 'dropping poolAdds removes the draft-day player', JSON.stringify(gone));
ok(gone.local === true, 'local non-draftDayAdd player still in the pool');
ok(errs.length === 0, '0 console errors', errs.slice(0, 4).join(' | '));

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
