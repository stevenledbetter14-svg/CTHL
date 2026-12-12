#!/usr/bin/env node
// build-1209 stage 2: Future Stars magazine page.
// Headless Chrome, ?room=local, Firebase failed as offline.
// 12/10 build-1210: profile pics removed (Steven 12/10 4:21 PM ET); the tab
// must not request MLB headshot images.
// 12/11 build-1211: text-only layout tightening (C1 stacked header, C2 desktop
// masonry, C3 write-up long/fallback/none accepted, C4 filter status + aria).
//   node tools/test-future-stars-1209.mjs [--shots <dir>]
import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const argv = process.argv.slice(2);
const arg = (k, d) => argv.includes(k) ? argv[argv.indexOf(k) + 1] : d;
const SHOTS = arg('--shots', '/tmp/shots-1209');
const SHA = '0d14b41021928580d27396b048e1654b486deee3f9de1fbdbc1f62afd55004cb';
const PROV_SRC = 'Built from MLB Pipeline (11/11) + Bleacher Report (11/9). Consensus of Callis & Mayo, Wilson and Law replaces it when their 2027 Top 100s are out.';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dataPath = path.join(ROOT, 'data/future-stars-2027.js');
const dataBuf = fs.readFileSync(dataPath);
const sha = crypto.createHash('sha256').update(dataBuf).digest('hex');
ok(sha === SHA, 'future-stars-2027.js sha256', sha);
const FS = new Function(dataBuf.toString('utf8') + '\nreturn FUTURE_STARS_2027;')();
const ranked = Object.entries(FS.players).filter(([, m]) => m.displayRank != null).sort((a, b) => a[1].displayRank - b[1].displayRank);
const nr = Object.entries(FS.players).filter(([, m]) => m.displayRank == null);
ok(Object.keys(FS.players).length === 54 && ranked.length === 51 && nr.length === 3, 'data has 54 players, 51 ranked and 3 NR');
ok(ranked.map(([, m]) => m.displayRank).every((n, i) => n === i + 1), 'displayRank is 1..51 with no gaps');
ok(FS.meta && FS.meta.status === 'provisional' && FS.meta.showFeaturePlaceholder === false, 'meta is provisional and the placeholder flag is off');

const tagAt = html.indexOf('data/future-stars-2027.js?v=2026.12.11-4');
const appAt = html.indexOf('if(DATA_FAIL) throw');
ok(tagAt > 0 && appAt > tagAt, 'future-stars script tag is before the app script, ?v=2026.12.11-4');
ok(html.includes(`'future-stars-2027.js': typeof FUTURE_STARS_2027 !== 'undefined'`), 'data-file guard checks FUTURE_STARS_2027');
ok(!html.includes('mlbstatic.com/team-logos'), 'index.html does not hotlink mlbstatic.com/team-logos');
ok(!/img\.mlbstatic\.com\/mlb-photos|\/headshot\/silo/.test(html), 'index.html does not request MLB people headshots');
ok(!/fsPhotoHTML|fsPhotoErr|fsHydratePhotos/.test(html), 'fsPhotoHTML / fsPhotoErr / fsHydratePhotos are gone');
ok(!/#view-futures \.fs-photo/.test(html) && !html.includes('class="fs-photo"') && !html.includes('No MLB photo yet'),
  'no .fs-photo CSS/markup and no silhouette fallback copy');
ok(!/fs40Only|toggleFs40|fs40Btn|fsFilters|id="fs40/.test(html), 'no On 40-man toggle (fs40 / toggleFs40 / fsFilters)');
ok(!/Kalshi|Polymarket|fsRoy|roy-board|Rookie of the Year odds/i.test(html), 'no AL Rookie of the Year odds board');
ok(html.includes("['futures','Future Stars']"), 'nav item Future Stars stays');
ok((html.split('function writeupDraft(id)').length === 2) && html.includes('return wu.approved_by == null || wu.approved_by === \'\';'),
  'card-back writeupDraft still keys off approved_by == null || ""');
ok(/function renderAll\(\)\{[\s\S]*?renderFutureStars/.test(html), 'renderAll calls renderFutureStars');
ok(fs.existsSync(path.join(ROOT, 'data/no-photo.svg')), 'data/no-photo.svg remains on disk (unused; nothing else referenced it)');
ok(fs.existsSync(path.join(ROOT, 'data/fonts/LobsterTwo-BoldItalic.woff2')), 'banner wordmark font is the woff2');
ok(html.includes("font-family:'Lobster Two'") && html.includes('LobsterTwo-BoldItalic.woff2?v=2026.12.11-4'), 'banner loads Lobster Two from data/fonts');
ok(!/#view-futures \.fs-srch/.test(html) && !/#view-futures \.fs-srcs/.test(html) && !html.includes('class="fs-srch"') && !html.includes('class="fs-srcs"'),
  'Sources heading/list CSS and markup are gone');
ok(!html.includes(String(FS.feature.note || '___no_note___').slice(0, 40)), 'feature.note is not copied into index.html');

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
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/fs-1209-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
let pages; for(let i = 0; i < 60; i++){ try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){} await sleep(200); }
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let idn = 0; const pend = {}; let errs = []; let mlbHeadshots = [];
const send = (method, params = {}) => new Promise(r => { const i = ++idn; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', m => { const d = JSON.parse(m);
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log ' + d.params.entry.text);
  if(d.method === 'Fetch.requestPaused'){
    const url = d.params.request.url, requestId = d.params.requestId;
    if(/firebaseio\.com/.test(url)) send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    else if(/mlbstatic\.com\/mlb-photos|\/headshot\//.test(url) || /img\.mlbstatic\.com/.test(url)){
      mlbHeadshots.push(url);
      send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    }
    else send('Fetch.continueRequest', { requestId });
  }
});
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 700)); return r.result.result.value; };
async function shot(name){
  if(!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const f = path.join(SHOTS, name);
  fs.writeFileSync(f, Buffer.from(r.result.data, 'base64'));
  console.log('screenshot', f);
}
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
await sleep(1200);
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL==='' && typeof FUTURE_STARS_2027!=='undefined'`), 'app loads (room=local) with FUTURE_STARS_2027');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));
await ev(`document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true`);

await ev(`(()=>{
  window._fsWuCheck = function(){
    const cards = [...document.querySelectorAll('#fsGrid .fs-entry')];
    let long = 0, fallback = 0, none = 0;
    const bad = [];
    cards.forEach(el => {
      const id = el.dataset.id;
      const wu = (typeof WRITEUPS2027 !== 'undefined' && WRITEUPS2027[id]) || {};
      const textLong = wu.textLong != null ? String(wu.textLong) : '';
      const text = wu.text != null ? String(wu.text) : '';
      const ps = [...el.querySelectorAll('.fs-wu p')].map(p => p.textContent);
      const tagEl = el.querySelector('.fs-pending-tag');
      const tag = tagEl ? tagEl.textContent : null;
      const pending = !!el.querySelector('.fs-wu-pending');
      let kind, pass;
      if(textLong.trim()){
        kind = 'long'; long++;
        pass = JSON.stringify(ps) === JSON.stringify(textLong.split('\\n\\n')) && !tagEl;
      } else if(text.trim()){
        kind = 'fallback'; fallback++;
        pass = ps.length === 1 && ps[0] === text && tag === 'Card-back text · long form pending';
      } else {
        kind = 'none'; none++;
        pass = pending;
      }
      if(!pass) bad.push({ id, kind, ps: ps.map(p => p.slice(0, 40)), tag, pending });
    });
    return { n: cards.length, long, fallback, none, bad, allOk: bad.length === 0 };
  };
  window._fsHeadCheck = function(){
    const entries = [...document.querySelectorAll('#fsGrid .fs-entry')];
    const idEl = document.querySelector('#fsGrid .fs-id');
    const idCs = getComputedStyle(idEl);
    let nameBelowStar = true, nameWrap = 0, tagBeside = 0, tagN = 0;
    const heads = [], wrapIds = [], tagFail = [];
    entries.forEach(el => {
      const head = el.querySelector('.fs-head');
      const star = el.querySelector('.fs-rk');
      const name = el.querySelector('.fs-name');
      const tag = el.querySelector('.fs-own');
      const hr = head.getBoundingClientRect();
      const sr = star.getBoundingClientRect();
      const nr = name.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(name).lineHeight);
      heads.push(hr.height);
      if(!(nr.top >= sr.bottom - 0.5)) nameBelowStar = false;
      if(nr.height > 1.5 * lh){ nameWrap++; wrapIds.push(el.dataset.id); }
      if(tag){
        tagN++;
        const tr = tag.getBoundingClientRect();
        if(tr.top < nr.bottom) tagBeside++;
        else tagFail.push(el.dataset.id);
      }
    });
    const head = document.querySelector('#fsGrid .fs-head');
    return {
      idDisplay: idCs.display, idDir: idCs.flexDirection, n: entries.length,
      maxHead: Math.max(...heads), minHead: Math.min(...heads),
      nameBelowStar, nameWrap, wrapIds, tagN, tagBeside, tagFail,
      headKids: head.children.length,
      headCols: getComputedStyle(head).gridTemplateColumns
    };
  };
  window._fsMasonry = function(){
    const entries = [...document.querySelectorAll('#fsGrid .fs-entry')];
    const box = el => {
      const r = el.getBoundingClientRect();
      return { id: el.dataset.id, rank: el.dataset.rank, order: +el.style.order,
        top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
    };
    const rects = entries.map(box);
    const overlaps = [];
    for(let i = 0; i < rects.length; i++){
      for(let j = i + 1; j < rects.length; j++){
        const a = rects[i], b = rects[j];
        if(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
          overlaps.push([a.id, b.id]);
      }
    }
    const colOf = sel => {
      const els = [...document.querySelectorAll(sel + ' .fs-entry')].map(box).sort((a,b) => a.top - b.top || a.order - b.order);
      const gaps = [];
      for(let i = 1; i < els.length; i++) gaps.push(els[i].top - els[i-1].bottom);
      return {
        ids: els.map(e => e.id), orders: els.map(e => e.order), ranks: els.map(e => e.rank),
        gaps, n: els.length, bottom: els.length ? Math.max(...els.map(e => e.bottom)) : 0
      };
    };
    const L = colOf('#fsColL'), R = colOf('#fsColR');
    const tallest = rects.length ? Math.max(...rects.map(r => r.height)) : 0;
    const gaps = L.gaps.concat(R.gaps);
    return {
      n: entries.length, overlaps, L, R, tallest, gaps,
      anyAbs: entries.some(el => el.style.position === 'absolute'),
      absN: entries.filter(el => el.style.position === 'absolute').length,
      bottomDiff: Math.abs(L.bottom - R.bottom),
      gapOk: gaps.every(g => Math.abs(g - 26) <= 1),
      ranks: entries.slice().sort((a,b) => (+a.style.order) - (+b.style.order)).map(c => c.dataset.rank)
    };
  };
  return true;
})()`);

const page = await ev(`(async()=>{
  show('futures');
  if(document.fonts && document.fonts.ready) await document.fonts.ready;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  show('futures');
  const cards = [...document.querySelectorAll('#fsGrid .fs-entry')].sort((a,b) => (+a.style.order) - (+b.style.order));
  const f = FUTURE_STARS_2027.feature;
  const root = document.getElementById('fsFeature');
  const g = document.querySelector('#fsGrid [data-id="pb0ae48e"]');
  const t = document.querySelector('#fsGrid [data-id="p594ec5d"]');
  const hope = document.querySelector('#fsGrid [data-id="p4da2d2a"]');
  const bodine = document.querySelector('#fsGrid [data-id="p401500c"]');
  const capsOf = el => [...el.querySelectorAll('.fs-cap')].map(c => c.firstElementChild.textContent);
  const kbo = [...g.querySelectorAll('.fs-stats')].find(s => (s.querySelector('.fs-cap span')||{}).textContent.startsWith('2025'));
  const logos = [...document.querySelectorAll('#fsLogos .fs-logo')];
  const dev = S.players.find(p => p.id === 'p218e0b7');
  const devCard = document.querySelector('#fsGrid [data-id="p218e0b7"]');
  const aria = document.querySelector('#fsGrid [data-id="pdc823df"]');
  const mag = getComputedStyle(document.getElementById('fsGrid'));
  const col = getComputedStyle(document.getElementById('fsColL'));
  const feat = getComputedStyle(document.querySelector('#fsFeature .fs-fcols'));
  return {
    n: cards.length,
    ranks: cards.map(c => c.dataset.rank),
    ids: cards.map(c => c.dataset.id),
    left: [...document.querySelectorAll('#fsColL .fs-entry')].map(c => +c.style.order),
    right: [...document.querySelectorAll('#fsColR .fs-entry')].map(c => +c.style.order),
    pill: document.querySelector('#fsRank .fs-pill').textContent,
    rtxt: document.querySelector('#fsRank .fs-rtxt').textContent,
    rsrc: document.querySelector('#fsRank .fs-rsrc').textContent,
    kicker: root.querySelector('.fs-kicker').textContent,
    title: root.querySelector('h2').textContent,
    byline: root.querySelector('.fs-by').textContent,
    factTitle: root.querySelector('.fs-fh').textContent,
    paras: [...root.querySelectorAll('.fs-fcols > p')].map(p => p.textContent),
    wantP: (f.intro||[]).concat(f.narrative||[]),
    dts: [...root.querySelectorAll('dt')].map(e => e.textContent),
    dds: [...root.querySelectorAll('dd')].map(e => e.textContent),
    wantL: (f.factbox||[]).map(r => r.label),
    wantV: (f.factbox||[]).map(r => r.value),
    lis: [...root.querySelectorAll('.fs-srcs li')].map(e => e.textContent),
    wantS: f.sources||[],
    noteIn: !!(f.note && document.getElementById('view-futures').textContent.includes(f.note)),
    srch: (root.querySelector('.fs-srch') && root.querySelector('.fs-srch').textContent) || '',
    srcDom: !!root.querySelector('.fs-srch, .fs-srcs'),
    rkClip: getComputedStyle(document.querySelector('#fsGrid .fs-rk')).clipPath,
    tmLogoN: document.querySelectorAll('#fsGrid .fs-chips .tm img').length,
    tmAbbrN: [...document.querySelectorAll('#fsGrid .fs-chips .tm')].filter(s => !s.querySelector('img') || /^[A-Z]{2,3}$/.test((s.textContent||'').trim())).length,
    gCaps: capsOf(g),
    gPending: g.querySelector('.fs-wu').textContent,
    gP: (g.querySelector('.fs-wu p') && g.querySelector('.fs-wu p').textContent) || '',
    gTag: (g.querySelector('.fs-pending-tag') && g.querySelector('.fs-pending-tag').textContent) || '',
    gWant: (WRITEUPS2027.pb0ae48e && WRITEUPS2027.pb0ae48e.text) || '',
    gPendingCls: g.className.includes('x') ? '' : (g.querySelector('.fs-wu-pending') ? 'yes' : ''),
    gNr: g.querySelector('.fs-rk').classList.contains('unr') && g.querySelector('.fs-rk b').textContent,
    gLab: g.querySelector('.fs-rklab').innerHTML.replace(/<br\\s*\\/?>/gi, ' '),
    gDash: kbo ? kbo.querySelectorAll('tbody td')[1].textContent : '',
    gMlb: !!g.querySelector('tr.mlb'),
    gAaa: [...g.querySelectorAll('td.lv')].some(td => td.textContent.indexOf('AAA') === 0),
    gTot: [...g.querySelectorAll('tr.tot td.lv')].map(td => td.textContent),
    gChip: [...g.querySelectorAll('.fs-chips span')].map(s => s.textContent),
    tCaps: capsOf(t),
    tChip: [...t.querySelectorAll('.fs-chips span')].map(s => s.textContent),
    tNr: t.querySelector('.fs-rk b').textContent,
    hopeP: [...hope.querySelectorAll('.fs-wu p')].map(p => p.textContent),
    hopeLong: WRITEUPS2027.p4da2d2a.textLong,
    hopeTag: !!hope.querySelector('.fs-pending-tag'),
    bodineP: [...bodine.querySelectorAll('.fs-wu p')].map(p => p.textContent),
    bodineLong: WRITEUPS2027.p401500c.textLong,
    bodineTag: !!bodine.querySelector('.fs-pending-tag'),
    filterStat: !!document.getElementById('fsFilterStat'),
    allPressed: (document.querySelector('#fsLogos .fs-logo.all') || {}).getAttribute ? document.querySelector('#fsLogos .fs-logo.all').getAttribute('aria-pressed') : null,
    ownDev: devCard.querySelector('.fs-own') && devCard.querySelector('.fs-own').textContent,
    ownInName: !!(devCard.querySelector('.fs-namerow .fs-own')),
    ownInWu: !!devCard.querySelector('.fs-wu .fs-own'),
    ariaOwn: !!(aria && aria.querySelector('.fs-own')),
    ariaAge: (BIO.pdc823df && BIO.pdc823df.age != null) ? String(BIO.pdc823df.age) : '',
    ariaChips: aria ? [...aria.querySelectorAll('.fs-chips span')].map(s => s.textContent) : [],
    ariaTot: aria ? [...aria.querySelectorAll('tr.tot td.lv')].map(td => td.textContent) : [],
    ariaMlb: aria ? !!aria.querySelector('tr.mlb') : false,
    photoN: document.querySelectorAll('#view-futures .fs-photo').length,
    npN: document.querySelectorAll('#view-futures .fs-np').length,
    headshotN: [...document.querySelectorAll('#view-futures img')].filter(im => /mlb-photos|headshot|no-photo/.test(im.src || im.getAttribute('data-src') || '')).length,
    noPhotoYet: /No MLB photo yet/.test(document.getElementById('view-futures').innerText),
    headCols: getComputedStyle(document.querySelector('#fsGrid .fs-head')).gridTemplateColumns,
    headKids: document.querySelector('#fsGrid .fs-head').children.length,
    holoBlend: getComputedStyle(document.querySelector('#fsGrid .fs-entry'), '::before').mixBlendMode,
    rkN: document.querySelectorAll('#fsGrid .fs-rk').length,
    logos: logos.map(b => ({ club: b.dataset.club || '', all: b.classList.contains('all'), on: b.classList.contains('on'), img: (b.querySelector('img')||{}).src || '', abbr: (b.querySelector('.abbr')||{}).textContent || '' })),
    teamLogoHits: [...document.querySelectorAll('img')].filter(im => /team-logos/.test(im.src || im.getAttribute('data-src') || '')).length,
    draftBadges: document.querySelectorAll('#view-futures .fs-draft').length,
    roy: /Kalshi|Polymarket|odds board/i.test(document.getElementById('view-futures').innerText),
    eta: /Sorted by ETA|On 40-man/.test(document.getElementById('view-futures').innerText),
    proj: !!document.querySelector('#fsGrid .proj, #fsGrid .cb-grid'),
    bannerWords: document.querySelector('#view-futures .fs-banner svg') ? document.querySelector('#view-futures .fs-banner svg').textContent : '',
    bannerImgs: document.querySelectorAll('#view-futures .fs-banner img').length,
    cols: mag.gridTemplateColumns,
    colDisplay: col.display,
    featCols: feat.columnCount,
    devPick: dev && dev.pick ? dev.pick.team + ' $' + dev.pick.price : ''
  };
})()`);

ok(page.n === 54, 'page renders 54 entries', String(page.n));
ok(same(page.ranks, [...Array(51)].map((_, i) => String(i + 1)).concat(['NR', 'NR', 'NR'])), 'ranks are 1..51 then three NR', page.ranks.join(','));
ok(page.ids[51] === 'pb0ae48e' && page.ids[52] === 'pf977fae' && page.ids[53] === 'p594ec5d', 'NR order is Gamboa, Honeycutt, Taira', page.ids.slice(51).join(','));
ok(page.left.length === 27 && page.right.length === 27 && page.left.every(n => n % 2 === 0) && page.right.every(n => n % 2 === 1),
  'even entries go left, odd entries go right (27-27)', JSON.stringify({ L: page.left.length, R: page.right.length }));
ok(page.pill === 'PROVISIONAL' && page.rtxt === FS.meta.label && page.rsrc === PROV_SRC, 'provisional strip is the spec sentence plus the source note', JSON.stringify({ pill: page.pill, rtxt: page.rtxt, rsrc: page.rsrc }));
ok(page.kicker === FS.feature.kicker && page.title === FS.feature.title && page.byline === FS.feature.byline && page.factTitle === FS.feature.factboxTitle,
  'feature kicker, title, byline and fact-box title are unmodified');
ok(same(page.paras, page.wantP) && same(page.dts, page.wantL) && same(page.dds, page.wantV),
  'feature intro, fact box and narrative match the file with no trimming',
  !same(page.paras, page.wantP) ? 'paras' : !same(page.dts, page.wantL) ? 'labels' : 'values');
ok(page.noteIn === false, 'feature.note is not page text');
ok(page.srcDom === false && page.lis.length === 0 && page.srch === '', 'Sources section is not rendered');
ok((!page.rkClip || page.rkClip === 'none') || !/50%\s*0%/.test(page.rkClip),
  'rank badge clip-path is not a star', page.rkClip);
ok(page.tmLogoN === 54 && page.tmAbbrN === 0, 'every entry shows a club logo instead of a team abbreviation',
  JSON.stringify({ logos: page.tmLogoN, abbr: page.tmAbbrN }));
ok(page.gNr === 'NR' && page.gLab === 'Not on prospect lists' && page.tNr === 'NR', 'NR stars and the not-on-lists label', page.gLab);
ok(page.gCaps.includes('2026 · MINORS + MLB') && page.gCaps.includes('2025 · KBO (KOREA)') && page.gDash === '—' && page.gMlb && page.gAaa && page.gTot.length === 0,
  'Gamboa has 2026 AAA+MLB (no total row in CARDS.s) and 2025 KBO with an em dash', JSON.stringify({ caps: page.gCaps, dash: page.gDash, mlb: page.gMlb, aaa: page.gAaa, tot: page.gTot }));
ok(page.gChip.includes('KBO signee') && page.tChip.includes('NPB signee'), 'NPB/KBO signee chips', page.gChip.concat(page.tChip).join(' | '));
ok(page.tCaps.length === 1 && page.tCaps[0] === '2026 · NPB (JAPAN)', 'Taira shows only the 2026 NPB line', JSON.stringify(page.tCaps));
ok(same(page.hopeP, [page.hopeLong]) && page.hopeTag === false, 'Zyhir Hope long write-up is the textLong paragraph');
ok(same(page.bodineP, [page.bodineLong]) && page.bodineTag === false, 'Caden Bodine long write-up is the textLong paragraph');
ok(page.ownDev === 'Birdland $5' && page.ownInName && !page.ownInWu && page.devPick === 'Birdland $5', 'De Vries stays, tagged Birdland $5 in the header', page.ownDev);
ok(page.ariaOwn === false, 'undrafted Arias has no draft tag');
ok(!page.ariaAge || page.ariaChips.includes('Age ' + page.ariaAge), 'age chip comes from BIO', JSON.stringify({ age: page.ariaAge, chips: page.ariaChips }));
ok(page.ariaTot.includes('MiLB total'), 'a hitter with a CARDS total row labels it MiLB total', JSON.stringify(page.ariaTot));
ok(page.photoN === 0 && page.npN === 0 && page.headshotN === 0 && page.noPhotoYet === false,
  'Future Stars tab has no .fs-photo, no headshot img, and no "No MLB photo yet"',
  JSON.stringify({ photoN: page.photoN, npN: page.npN, headshotN: page.headshotN, noPhotoYet: page.noPhotoYet }));
ok(page.headKids === 1 && page.headCols.split(/ (?![^()]*\))/).filter(Boolean).length === 1,
  '.fs-head is a single column so rank badge, name and info take full width',
  JSON.stringify({ kids: page.headKids, cols: page.headCols }));
ok(page.holoBlend === 'color' && page.rkN === 54,
  'holo frame on the entry and rank badge stay',
  JSON.stringify({ holo: page.holoBlend, rkN: page.rkN }));
ok(page.logos.length === 16 && page.logos[0].all && page.logos[0].on && same(page.logos.slice(1).map(b => b.club), ['NYY','TOR','TBR','BAL','BOS','CLE','CHW','MIN','DET','KCR','HOU','SEA','LAA','TEX','ATH']),
  'logo row is All plus the 15 AL clubs');
ok(page.logos.slice(1).every(b => (b.img.startsWith('data:') || b.abbr === b.club) && !/mlbstatic|team-logos/.test(b.img)), 'club buttons use LOGO data URIs or an abbreviation');
ok(page.teamLogoHits === 0 && page.draftBadges === 0 && page.roy === false && page.eta === false && page.proj === false, 'no team-logo hotlink, DRAFT badge, ROY board, ETA control, or projection table');
ok(/Future Stars/.test(page.bannerWords) && page.bannerImgs === 0, 'banner is our SVG wordmark');
ok(page.colDisplay === 'flex' && String(page.featCols) === '2' && page.cols.split(' ').length >= 2, 'desktop is two columns for entries and the feature', JSON.stringify({ cols: page.cols, col: page.colDisplay, feat: page.featCols }));

const wu = await ev(`_fsWuCheck()`);
console.log(`info  long ${wu.long} / fallback ${wu.fallback} / none ${wu.none}`);
ok(wu.n === 54 && wu.allOk, 'write-ups match long form, card-back fallback, or pending', JSON.stringify({ long: wu.long, fallback: wu.fallback, none: wu.none, bad: wu.bad.slice(0, 3) }));

const paths = await ev(`(()=>{
  const ids = [...document.querySelectorAll('#fsGrid .fs-entry')].map(c => c.dataset.id);
  const id = ids.find(x => WRITEUPS2027[x] && String(WRITEUPS2027[x].text || '').trim()) || ids[0];
  const rec = WRITEUPS2027[id] || (WRITEUPS2027[id] = {});
  const had = Object.prototype.hasOwnProperty.call(rec, 'textLong');
  const saved = rec.textLong;
  rec.textLong = '';
  renderFutureStars();
  const el1 = document.querySelector('#fsGrid [data-id="'+id+'"]');
  const fallback = {
    p: (el1.querySelector('.fs-wu p') && el1.querySelector('.fs-wu p').textContent) || '',
    tag: (el1.querySelector('.fs-pending-tag') && el1.querySelector('.fs-pending-tag').textContent) || '',
    want: String(rec.text || '')
  };
  if(had) rec.textLong = saved; else delete rec.textLong;
  renderFutureStars();
  rec.textLong = 'Long one.\\n\\nLong two.';
  renderFutureStars();
  const el2 = document.querySelector('#fsGrid [data-id="'+id+'"]');
  const longPath = {
    ps: [...el2.querySelectorAll('.fs-wu p')].map(p => p.textContent),
    tag: !!el2.querySelector('.fs-pending-tag')
  };
  if(had) rec.textLong = saved; else delete rec.textLong;
  renderFutureStars();
  return { id, fallback, longPath, after: _fsWuCheck() };
})()`);
ok(paths.fallback.p === paths.fallback.want && paths.fallback.tag === 'Card-back text · long form pending',
  'fallback path: card-back text and pending tag after clearing textLong', paths.id);
ok(same(paths.longPath.ps, ['Long one.', 'Long two.']) && paths.longPath.tag === false,
  'long-form path: two paragraphs and no pending tag', JSON.stringify(paths.longPath));
ok(paths.after.n === 54 && paths.after.allOk, 'write-ups match the data again after restore', JSON.stringify({ long: paths.after.long, fallback: paths.after.fallback, none: paths.after.none, bad: paths.after.bad.slice(0, 3) }));

await ev(`(async()=>{
  if(document.fonts && document.fonts.ready) await document.fonts.ready;
  const name = document.querySelector('#fsGrid .fs-name');
  const wuEl = document.querySelector('#fsGrid .fs-wu');
  if(name) getComputedStyle(name).fontFamily;
  if(wuEl) getComputedStyle(wuEl).fontFamily;
  if(document.fonts && document.fonts.ready) await document.fonts.ready;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  show('futures');
  return true;
})()`);

const head1280 = await ev(`_fsHeadCheck()`);
ok(head1280.idDisplay === 'flex' && head1280.idDir === 'column', 'at 1280 .fs-id is a stacked flex column', JSON.stringify({ display: head1280.idDisplay, dir: head1280.idDir }));
ok(head1280.nameBelowStar, 'at 1280 every name sits below its rank badge');
ok(head1280.maxHead <= 164, 'at 1280 every .fs-head is ≤ 164px', JSON.stringify({ max: head1280.maxHead, min: head1280.minHead }));
ok(head1280.nameWrap === 0, 'at 1280 no player name wraps', JSON.stringify(head1280.wrapIds));
ok(head1280.tagN > 0 && head1280.tagBeside === head1280.tagN, 'at 1280 every draft tag sits beside its name', JSON.stringify({ tagN: head1280.tagN, beside: head1280.tagBeside, fail: head1280.tagFail }));

const masonryAssert = (m, label, extra = {}) => {
  ok(m.overlaps.length === 0, `${label}: 0 overlaps`, JSON.stringify(m.overlaps.slice(0, 4)));
  if(!extra.noAbs) ok(m.gapOk, `${label}: gaps 26 ±1`, JSON.stringify({ n: m.n, gaps: (m.gaps || []).map(g => Math.round(g * 10) / 10) }));
  if(extra.n != null) ok(m.n === extra.n, `${label}: ${extra.n} entries`, String(m.n));
  if(extra.abs) ok(m.anyAbs === true, `${label}: entries use position:absolute`, `absN=${m.absN}`);
  if(extra.noAbs) ok(m.anyAbs === false && m.absN === 0, `${label}: no inline position:absolute`, `absN=${m.absN}`);
  if(extra.balance) ok(m.bottomDiff < m.tallest, `${label}: column bottoms within tallest entry`, JSON.stringify({ diff: m.bottomDiff, tallest: m.tallest }));
  if(extra.bos) ok(m.L.n === 2 && m.R.n === 1 && same(m.ranks, ['1', '37', 'NR']),
    `${label}: 2 left, 1 right, ranks 1, 37, NR`, JSON.stringify({ L: m.L.n, R: m.R.n, ranks: m.ranks }));
};

const mBase = await ev(`_fsMasonry()`);
masonryAssert(mBase, 'masonry base', { n: 54, abs: true, balance: true });

ok(page.filterStat === false && page.allPressed === 'true', 'with no filter, #fsFilterStat is absent and All is aria-pressed=true', JSON.stringify({ stat: page.filterStat, all: page.allPressed }));

await shot('fs-desktop.png');
await ev(`window.scrollTo(0,0); document.getElementById('fsGrid').scrollIntoView({block:'start'})`);
await shot('fs-desktop-top.png');
await ev(`(()=>{
  const cards = [...document.querySelectorAll('#fsGrid .fs-entry')].sort((a,b) => (+a.style.order) - (+b.style.order));
  const mid = cards[24] || cards[Math.floor(cards.length / 2)];
  mid.scrollIntoView({block:'start'});
  return mid.dataset.id;
})()`);
await shot('fs-desktop-middle.png');
await ev(`document.querySelector('#fsGrid [data-id="p4da2d2a"]').scrollIntoView({block:'start'})`);
await shot('fs-desktop-longform.png');
await ev(`window.scrollTo(0,0)`);

const filt = await ev(`(()=>{
  const idsOf = () => [...document.querySelectorAll('#fsGrid .fs-entry')].sort((a,b)=>(+a.style.order)-(+b.style.order)).map(c => c.dataset.id);
  const bos = fsEntries().filter(r => fsTeamKey(r.p.team) === 'BOS').map(r => r.p.id);
  document.querySelector('#fsLogos [data-club="BOS"]').click();
  const on = idsOf();
  const ranks = [...document.querySelectorAll('#fsGrid .fs-entry')].sort((a,b)=>(+a.style.order)-(+b.style.order)).map(c => c.dataset.rank);
  const teams = [...document.querySelectorAll('#fsGrid .fs-entry')].map(c => c.dataset.team);
  document.querySelector('#fsLogos [data-club="BOS"]').click();
  const cleared = idsOf();
  document.querySelector('#fsLogos [data-club="SEA"]').click();
  const sea = idsOf().length;
  document.querySelector('#fsLogos .fs-logo.all').click();
  const all = idsOf();
  return { bos, on, ranks, teams, cleared: cleared.length, sea, all: all.length, allOn: document.querySelector('#fsLogos .fs-logo.all').classList.contains('on') };
})()`);
ok(same(filt.on, filt.bos) && filt.on[filt.on.length - 1] === 'pb0ae48e' && filt.teams.every(t => t === 'BOS'),
  'BOS logo keeps rank order and leaves Gamboa last', JSON.stringify({ on: filt.on, ranks: filt.ranks }));
ok(filt.cleared === 54 && filt.sea > 0 && filt.sea < 54 && filt.all === 54 && filt.allOn, 'same logo again, or All, clears the filter', JSON.stringify({ cleared: filt.cleared, sea: filt.sea, all: filt.all }));

const c4 = await ev(`(()=>{
  const none = { stat: !!document.getElementById('fsFilterStat'), all: document.querySelector('#fsLogos .fs-logo.all').getAttribute('aria-pressed'), logos: document.querySelectorAll('#fsLogos .fs-logo').length };
  document.querySelector('#fsLogos [data-club="BOS"]').click();
  const bosEl = document.querySelector('#fsLogos [data-club="BOS"]');
  const bos = {
    text: (document.getElementById('fsFilterStat') && document.getElementById('fsFilterStat').textContent) || '',
    pressed: bosEl.getAttribute('aria-pressed'),
    logos: document.querySelectorAll('#fsLogos .fs-logo').length,
    n: document.querySelectorAll('#fsGrid .fs-entry').length
  };
  document.querySelector('#fsLogos .fs-fclear').click();
  const cleared = {
    stat: !!document.getElementById('fsFilterStat'),
    n: document.querySelectorAll('#fsGrid .fs-entry').length,
    all: document.querySelector('#fsLogos .fs-logo.all').getAttribute('aria-pressed')
  };
  return { none, bos, cleared };
})()`);
ok(c4.none.stat === false && c4.none.all === 'true', 'C4: no filter means no #fsFilterStat and All aria-pressed=true', JSON.stringify(c4.none));
ok(c4.bos.text.indexOf('Showing BOS · 3') === 0 && c4.bos.pressed === 'true' && c4.bos.logos === 16,
  'C4: BOS status line, aria-pressed, still 16 logo buttons', JSON.stringify(c4.bos));
ok(c4.cleared.stat === false && c4.cleared.n === 54, 'C4: Show all removes the status and shows 54', JSON.stringify(c4.cleared));

const mFilt = await ev(`(()=>{
  document.querySelector('#fsLogos [data-club="BOS"]').click();
  const bos = _fsMasonry();
  document.querySelector('#fsLogos [data-club="SEA"]').click();
  const sea = _fsMasonry();
  document.querySelector('#fsLogos .fs-logo.all').click();
  const all = _fsMasonry();
  return { bos, sea, all };
})()`);
masonryAssert(mFilt.bos, 'masonry after BOS', { n: 3, abs: true, bos: true });
masonryAssert(mFilt.sea, 'masonry after SEA', { abs: true });
masonryAssert(mFilt.all, 'masonry after All', { n: 54, abs: true, balance: true });

await ev(`(()=>{ document.querySelector('#fsLogos [data-club="BOS"]').click(); window.scrollTo(0,0); document.getElementById('fsGrid').scrollIntoView({block:'start'}); })()`);
await shot('fs-desktop-bos.png');
await ev(`document.querySelector('#fsLogos .fs-logo.all').click()`);

const mTab = await ev(`(()=>{
  show('list'); renderAll(); show('futures');
  const all = _fsMasonry();
  document.querySelector('#fsLogos [data-club="BOS"]').click();
  show('list'); renderAll(); show('futures');
  const bos = _fsMasonry();
  document.querySelector('#fsLogos .fs-logo.all').click();
  const cleared = _fsMasonry();
  return { all, bos, cleared };
})()`);
masonryAssert(mTab.all, 'masonry after tab switch', { n: 54, abs: true, balance: true });
masonryAssert(mTab.bos, 'masonry after tab switch with BOS', { n: 3, abs: true, bos: true });
masonryAssert(mTab.cleared, 'masonry after tab switch then clear', { n: 54, abs: true, balance: true });

const live = await ev(`(()=>{
  const id = 'pdc823df';
  const p = S.players.find(x => x.id === id);
  const was = p.pick;
  p.pick = { team: 'Dealers', price: 9, keeper: false, taxi: false };
  renderFutureStars();
  const fromPickOnly = (document.querySelector('#fsGrid [data-id="'+id+'"] .fs-own') || {}).textContent || '';
  p.pick = was;
  S.picks.push({ pid: id, name: p.name, team: 'BozOs', price: 11, keeper: false, taxi: false, t: 1 });
  renderAll();
  const auction = (document.querySelector('#fsGrid [data-id="'+id+'"] .fs-own') || {}).textContent || '';
  const still = !!document.querySelector('#fsGrid [data-id="'+id+'"]');
  removePick(id);
  const afterUndo = (document.querySelector('#fsGrid [data-id="'+id+'"] .fs-own') || {}).textContent || '';
  const back = !!document.querySelector('#fsGrid [data-id="'+id+'"]');
  S.taxi.push({ round: 1, team: 'Xpress', pid: id, name: p.name });
  renderAll();
  const taxi = (document.querySelector('#fsGrid [data-id="'+id+'"] .fs-own') || {}).textContent || '';
  S.taxi = S.taxi.filter(t => t.pid !== id);
  renderAll();
  const cleared = (document.querySelector('#fsGrid [data-id="'+id+'"] .fs-own') || {}).textContent || '';
  const card = document.querySelector('#fsGrid [data-id="'+id+'"]');
  card.click();
  const opened = { open: document.getElementById('pickDlg').open, name: document.getElementById('dlgName').textContent };
  document.getElementById('pickDlg').close();
  return { fromPickOnly, auction, still, afterUndo, back, taxi, cleared, opened };
})()`);
ok(live.fromPickOnly === '' && live.auction === 'BozOs $11' && live.still && live.afterUndo === '' && live.back,
  'the tag reads S.picks via renderAll, and removePick (undo) clears it', JSON.stringify({ only: live.fromPickOnly, auction: live.auction, after: live.afterUndo }));
ok(live.taxi === 'Xpress $0' && live.cleared === '', 'a taxi row with no auction price shows $0, then drops when the row is gone', live.taxi);
ok(live.opened.open === true && live.opened.name === 'Franklin Arias', 'clicking an entry opens that player card', JSON.stringify(live.opened));

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(300);
const mobile = await ev(`(()=>{
  const mag = getComputedStyle(document.getElementById('fsGrid'));
  const col = getComputedStyle(document.getElementById('fsColL'));
  const feat = getComputedStyle(document.querySelector('#fsFeature .fs-fcols'));
  const head = getComputedStyle(document.querySelector('#fsGrid .fs-head'));
  const cards = [...document.querySelectorAll('#fsGrid .fs-entry')];
  const byTop = cards.slice().sort((a,b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  return {
    mq: matchMedia('(max-width:1000px)').matches,
    cols: mag.gridTemplateColumns,
    colDisplay: col.display,
    featCols: feat.columnCount,
    headCols: head.gridTemplateColumns,
    order: byTop.map(c => +c.style.order),
    n: cards.length
  };
})()`);
ok(mobile.mq && mobile.colDisplay === 'contents' && String(mobile.featCols) === '1' && mobile.n === 54, 'at 390px the magazine is one column', JSON.stringify(mobile));
ok(mobile.headCols.split(/ (?![^()]*\))/).filter(Boolean).length === 1, 'at 390px .fs-head is a single column', mobile.headCols);
ok(same(mobile.order, [...Array(54)].map((_, i) => i)), 'narrow layout reads in rank order', mobile.order.slice(0, 8).join(',') + '…');

const head390 = await ev(`_fsHeadCheck()`);
ok(head390.idDisplay === 'flex' && head390.idDir === 'column', 'at 390 .fs-id is a stacked flex column', JSON.stringify({ display: head390.idDisplay, dir: head390.idDir }));
ok(head390.nameBelowStar, 'at 390 the header is stacked (name below rank badge)');
ok(head390.maxHead <= 165, 'at 390 every .fs-head is ≤ 165px', JSON.stringify({ max: head390.maxHead, min: head390.minHead }));
ok(head390.nameWrap === 0, 'at 390 no player name wraps', JSON.stringify(head390.wrapIds));

const m390 = await ev(`_fsMasonry()`);
masonryAssert(m390, 'masonry at 390', { n: 54, noAbs: true });

await ev(`window.scrollTo(0,0); document.getElementById('fsGrid').scrollIntoView({block:'start'})`);
await shot('fs-mobile.png');
await shot('fs-mobile-grid.png');
await ev(`(()=>{ document.querySelector('#fsLogos [data-club="BOS"]').click(); window.scrollTo(0,0); document.getElementById('fsGrid').scrollIntoView({block:'start'}); })()`);
await shot('fs-mobile-bos.png');
await ev(`document.querySelector('#fsLogos .fs-logo.all').click()`);

await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(300);
const mResize = await ev(`(()=>{ show('futures'); return _fsMasonry(); })()`);
masonryAssert(mResize, 'masonry after resize back to 1280', { n: 54, abs: true, balance: true });

ok(mlbHeadshots.length === 0, 'Future Stars tab made no MLB headshot image request', mlbHeadshots.slice(0, 3).join(' | '));
ok(errs.length === 0, '0 console errors after the Future Stars checks', errs.slice(0, 4).join(' | '));
ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
