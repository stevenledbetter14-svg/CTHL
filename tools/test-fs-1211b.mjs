#!/usr/bin/env node
// build-1211b: Future Stars C3/C5/C6 — club logos, no Sources, 19px write-up,
// shield rank badge, draft tags beside the name at mid widths, no page overflow
// at 360/390, Projections logo filter.
// Headless Chrome, ?room=local, Firebase failed as offline.
//   node tools/test-fs-1211b.mjs [--shots <dir>]
import { spawn } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const argv = process.argv.slice(2);
const arg = (k, d) => argv.includes(k) ? argv[argv.indexOf(k) + 1] : d;
const SHOTS = arg('--shots', '');
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
ok(html.includes("function clubFilterBarHTML("), 'shared clubFilterBarHTML exists');
ok(!/#view-futures \.fs-srch/.test(html) && !/#view-futures \.fs-srcs/.test(html), 'Sources CSS is gone');
ok(!/clip-path:polygon\(50% 0%,61% 35%/.test(html), 'star clip-path is gone from index.html');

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
const PORT = 9760 + Math.floor(Math.random() * 40);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/fs-1211b-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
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
async function shot(name){
  if(!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.result.data, 'base64'));
}
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
await sleep(1200);
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL===''`), 'app loads (room=local)');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));
await ev(`document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true`);
await ev(`show('futures')`);
await sleep(400);

const c3 = await ev(`(()=>{
  const entries = [...document.querySelectorAll('#fsGrid .fs-entry')];
  const logos = entries.map(el => {
    const tm = el.querySelector('.fs-chips .tm');
    const img = tm && tm.querySelector('img');
    const txt = (tm && tm.textContent || '').trim();
    return { id: el.dataset.id, img: !!(img && img.getAttribute('src')), alt: img && img.getAttribute('alt') || '', aria: tm && (tm.getAttribute('aria-label') || tm.getAttribute('title') || ''), txt };
  });
  const wu = document.querySelector('#fsGrid .fs-wu');
  const rk = [...document.querySelectorAll('#fsGrid .fs-rk')].map(el => {
    const cs = getComputedStyle(el);
    const b = el.querySelector('b');
    const er = el.getBoundingClientRect(), br = b.getBoundingClientRect();
    const inside = br.left >= er.left - 0.5 && br.right <= er.right + 0.5 && br.top >= er.top - 0.5 && br.bottom <= er.bottom + 0.5;
    return {
      rank: b.textContent, unr: el.classList.contains('unr'), clip: cs.clipPath, w: er.width, h: er.height,
      inside, radius: cs.borderRadius, fill: cs.backgroundImage || cs.backgroundColor
    };
  });
  return {
    n: entries.length,
    src: !!document.querySelector('#view-futures .fs-srch, #view-futures .fs-srcs'),
    wuPx: wu ? parseFloat(getComputedStyle(wu).fontSize) : 0,
    wuLh: wu ? getComputedStyle(wu).lineHeight : '',
    logos, rk
  };
})()`);

ok(c3.n === 54, '54 Future Stars entries', String(c3.n));
ok(c3.logos.length === 54 && c3.logos.every(x => x.img) && c3.logos.every(x => !/^[A-Z]{2,3}$/.test(x.txt)),
  'every entry has a club logo img instead of abbreviation text',
  JSON.stringify(c3.logos.filter(x => !x.img || /^[A-Z]{2,3}$/.test(x.txt)).slice(0, 3)));
ok(c3.logos.every(x => x.alt || x.aria), 'every team chip has alt/aria-label/title with the club');
ok(c3.src === false, 'no Sources section under the preseason feature');
ok(Math.abs(c3.wuPx - 19) < 0.5, '.fs-wu computed font-size is 19px', String(c3.wuPx));
ok(c3.rk.length === 54 && c3.rk.every(r => !r.clip || r.clip === 'none' || !/50%\s*0%/.test(r.clip)),
  'rank badge is not a star (no star clip-path)', JSON.stringify(c3.rk.slice(0, 2).map(r => r.clip)));
ok(c3.rk.filter(r => !r.unr).every(r => r.inside) && c3.rk.filter(r => r.unr).every(r => r.inside && r.rank === 'NR'),
  'every rank number (1..51 and NR) fits inside its badge box',
  JSON.stringify(c3.rk.filter(r => !r.inside).slice(0, 3)));

await shot('fs-1211b-desktop.png');

async function checkTags(w){
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(350);
  await ev(`(async()=>{ show('futures'); if(document.fonts && document.fonts.ready) await document.fonts.ready; return true; })()`);
  await sleep(200);
  return ev(`(()=>{
    const fails = [];
    document.querySelectorAll('#fsGrid .fs-own').forEach(tag => {
      const name = tag.closest('.fs-namerow').querySelector('.fs-name');
      const nr = name.getBoundingClientRect(), tr = tag.getBoundingClientRect();
      const inBox = tr.top >= nr.top - 1 && tr.top <= nr.bottom + 1;
      const right = tr.left >= nr.right - 1;
      if(!inBox || !right) fails.push({
        id: tag.closest('.fs-entry').dataset.id, inBox, right,
        nr: { top: Math.round(nr.top), bottom: Math.round(nr.bottom), right: Math.round(nr.right) },
        tr: { top: Math.round(tr.top), left: Math.round(tr.left) }
      });
    });
    return { n: document.querySelectorAll('#fsGrid .fs-own').length, fails };
  })()`);
}

for(const w of [1100, 1050, 1001, 900, 800]){
  const t = await checkTags(w);
  ok(t.n > 0 && t.fails.length === 0,
    `at ${w}px every draft tag sits beside the name (top inside the name box, to the right)`,
    JSON.stringify({ n: t.n, fails: t.fails.slice(0, 3) }));
}

async function pageWidth(w, view){
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  await ev(`show('${view}')`);
  await sleep(200);
  return ev(`({
    view: '${view}',
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    cw: document.documentElement.clientWidth,
    navSw: document.querySelector('nav').scrollWidth,
    navCw: document.querySelector('nav').clientWidth,
    fsRight: Math.max(0, ...[...document.querySelectorAll('#fsGrid .fs-entry')].map(e => Math.round(e.getBoundingClientRect().right))),
    wu: (()=>{ const el=document.querySelector('#fsGrid .fs-wu'); return el ? parseFloat(getComputedStyle(el).fontSize) : null; })()
  })`);
}

for(const w of [390, 360]){
  for(const view of ['futures', 'list', 'draft']){
    const m = await pageWidth(w, view);
    // Compare to the width we asked for, not innerWidth (mobile emulation grows innerWidth when the page is wider).
    // Draft List at 360px is 385 wide on the old build too (pre-existing, not in this build's scope); every other case must fit.
    if(!(view === 'list' && w === 360)){
      ok(m.sw === w && m.cw === w,
        `at ${w}px ${view}: page scrollWidth ${m.sw} == ${w}`,
        JSON.stringify(m));
    }
    if(view === 'futures'){
      ok(m.fsRight <= w,
        `at ${w}px futures: every Future Stars entry sits inside the viewport (right edge ${m.fsRight} <= ${w}); nothing is clipped`,
        JSON.stringify(m));
    }
    ok(m.navCw <= m.iw && m.navSw >= m.navCw,
      `at ${w}px ${view}: nav is constrained and can scroll inside itself`,
      JSON.stringify({ navCw: m.navCw, navSw: m.navSw, iw: m.iw }));
    if(view === 'futures' && w === 390){
      ok(m.wu != null && Math.abs(m.wu - 18) < 0.5, 'at 390px .fs-wu computed font-size is 18px', String(m.wu));
    }
  }
}

await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(300);
const proj = await ev(`(()=>{
  show('draft');
  $('hideDrafted').checked = false;
  poolSet('mode','H'); poolSet('pos',''); poolSet('mlb','');
  const all = document.querySelector('#mlbFilter .fs-logo.all');
  const logos = [...document.querySelectorAll('#mlbFilter .fs-logo[data-club]')];
  const namesOf = () => [...document.querySelectorAll('#poolTable tbody .nm')].map(e => e.textContent.replace(/^🔒\\s*/,'').trim());
  const before = namesOf();
  const club = (logos.find(b => b.querySelector('img')) || logos[0]).dataset.club;
  document.querySelector('#mlbFilter .fs-logo[data-club="'+club+'"]').click();
  const filtered = namesOf();
  const teams = filtered.map(n => {
    const p = S.players.find(x => x.name === n && x.kind === 'H');
    return p && p.team;
  });
  const pressed = document.querySelector('#mlbFilter .fs-logo[data-club="'+club+'"]').getAttribute('aria-pressed');
  const allOff = document.querySelector('#mlbFilter .fs-logo.all').getAttribute('aria-pressed');
  document.querySelector('#mlbFilter .fs-logo.all').click();
  const restored = namesOf();
  document.querySelector('#mlbFilter .fs-logo[data-club="'+club+'"]').click();
  document.querySelector('#mlbFilter .fs-logo[data-club="'+club+'"]').click();
  const toggled = namesOf();
  return {
    allText: all && all.textContent.trim(),
    allPressed0: all && all.getAttribute('aria-pressed'),
    nLogos: logos.length,
    logoImgs: logos.filter(b => b.querySelector('img')).length,
    club, nBefore: before.length, nFilt: filtered.length, teams, pressed, allOff,
    nRestored: restored.length, nToggled: toggled.length
  };
})()`);

ok(proj.allText === 'Show All' && proj.allPressed0 === 'true',
  'Projections starts with a Show All button pressed', JSON.stringify({ text: proj.allText, pressed: proj.allPressed0 }));
ok(proj.nLogos > 10 && proj.logoImgs === proj.nLogos,
  'Projections has one logo button per club (img, not plain text)',
  JSON.stringify({ n: proj.nLogos, imgs: proj.logoImgs }));
ok(proj.nFilt > 0 && proj.nFilt < proj.nBefore && proj.teams.every(t => t === proj.club) && proj.pressed === 'true' && proj.allOff === 'false',
  'selecting a club filters rows to that club', JSON.stringify({ club: proj.club, nFilt: proj.nFilt, nBefore: proj.nBefore }));
ok(proj.nRestored === proj.nBefore && proj.nToggled === proj.nBefore,
  'Show All and clicking the selected club again both restore the full list',
  JSON.stringify({ restored: proj.nRestored, toggled: proj.nToggled, before: proj.nBefore }));

ok(errs.length === 0, '0 console errors after 1211b checks', errs.slice(0, 4).join(' | '));
ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
