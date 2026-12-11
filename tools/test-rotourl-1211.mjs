#!/usr/bin/env node
// build-1211b: ROTOURL full-URL overrides. Headless Chrome, ?room=local.
//   node tools/test-rotourl-1211.mjs
import { spawn } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path'; import vm from 'vm';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
ok(/if\(typeof ROTOURL!=='undefined'\)/.test(html), 'rotoUrl() has a typeof ROTOURL guard');

const fn = name => (html.match(new RegExp(`function ${name}\\([^)]*\\)\\{[\\s\\S]*?\\n\\}`)) || [''])[0];
const ctx = vm.createContext({ ROTOID: { aaronjudge: ['aaron-judge', '48898'] } });
vm.runInContext(fn('knorm') + '\n' + fn('rotoUrl') + '\nglobalThis.__r = rotoUrl({name:"Aaron Judge"}); globalThis.__g = rotoUrl({name:"Nobody In Particular"});', ctx);
ok(ctx.__r && ctx.__r.direct && /\/mlb\/aaron-judge\/48898\/news$/.test(ctx.__r.url),
  'typeof guard: with ROTOURL undefined a ROTOID player still builds /mlb/slug/id/news', JSON.stringify(ctx.__r));
ok(ctx.__g && ctx.__g.direct === false && ctx.__g.url === 'https://www.nbcsports.com/fantasy/baseball/player-news',
  'typeof guard: with ROTOURL undefined a missing player still hits the generic hub', JSON.stringify(ctx.__g));

const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
const PORT = 9740 + Math.floor(Math.random() * 40);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/rotourl-1211-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
let pages; for(let i = 0; i < 60; i++){ try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){} await sleep(200); }
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let idn = 0; const pend = {}; let errs = [];
const send = (method, params = {}) => new Promise(r => { const i = ++idn; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', m => { const d = JSON.parse(m);
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Fetch.requestPaused'){
    if(/firebaseio\.com/.test(d.params.request.url)) send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'InternetDisconnected' });
    else send('Fetch.continueRequest', { requestId: d.params.requestId });
  }
});
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 700)); return r.result.result.value; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
await sleep(1200);
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL==='' && typeof ROTOURL!=='undefined'`), 'app loads (room=local) with ROTOURL');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));

const report = await ev(`(()=>{
  const eight = Object.entries(ROTOURL).map(([k, url]) => {
    const p = S.players.find(x => knorm(x.name) === k);
    const r = p ? rotoUrl(p) : null;
    return { k, name: p && p.name, url: r && r.url, direct: r && r.direct, want: url, ok: !!(p && r && r.direct && r.url === url) };
  });
  const normal = S.players.find(p => ROTOID[knorm(p.name)] && !ROTOURL[knorm(p.name)] && !(p.rwId && p.rwSlug));
  const n = normal && rotoUrl(normal);
  const pair = normal && ROTOID[knorm(normal.name)];
  const neither = S.players.find(p => !ROTOID[knorm(p.name)] && !ROTOURL[knorm(p.name)] && !(p.rwId && p.rwSlug));
  const g = neither && rotoUrl(neither);
  return {
    eight, nKeys: Object.keys(ROTOURL).length,
    normal: normal && { name: normal.name, url: n.url, direct: n.direct, want: 'https://www.nbcsports.com/mlb/' + pair[0] + '/' + pair[1] + '/news' },
    neither: neither && { name: neither.name, url: g.url, direct: g.direct }
  };
})()`);

ok(report.nKeys === 8, 'ROTOURL has 8 keys', String(report.nKeys));
ok(report.eight.length === 8 && report.eight.every(x => x.ok),
  'rotoUrl() for each of the 8 ROTOURL players returns {url: full ROTOURL url, direct:true}',
  JSON.stringify(report.eight.filter(x => !x.ok).slice(0, 3)));
ok(report.normal && report.normal.direct && report.normal.url === report.normal.want && /\/mlb\/[^/]+\/[^/]+\/news$/.test(report.normal.url),
  'a normal ROTOID player still returns /mlb/slug/id/news', JSON.stringify(report.normal));
ok(report.neither && report.neither.direct === false && report.neither.url === 'https://www.nbcsports.com/fantasy/baseball/player-news',
  'a player in neither ROTOID nor ROTOURL returns the generic player-news hub with direct:false', JSON.stringify(report.neither));

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
