#!/usr/bin/env node
// build-1209 stage 2: Future Stars magazine page.
// Headless Chrome, ?room=local, Firebase failed as offline.
// 12/10 build-1210: profile pics removed (Steven 12/10 4:21 PM ET); the tab
// must not request MLB headshot images.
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
const SRC = '/workspace/cthl-update-1209/data/future-stars-2027.js';
const SHA = 'fea507156bef1f56370f4ab698133f3be6f6a3ed04e4fc1f15a02f77aba6e181';
const PROV_SRC = 'Built from MLB Pipeline (11/11) + Bleacher Report (11/9). Consensus of Callis & Mayo, Wilson and Law replaces it when their 2027 Top 100s are out.';
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dataPath = path.join(ROOT, 'data/future-stars-2027.js');
const dataBuf = fs.readFileSync(dataPath);
const sha = crypto.createHash('sha256').update(dataBuf).digest('hex');
ok(sha === SHA && fs.readFileSync(SRC).equals(dataBuf), 'future-stars-2027.js is the current file, byte-for-byte', sha);
const FS = new Function(dataBuf.toString('utf8') + '\nreturn FUTURE_STARS_2027;')();
const ranked = Object.entries(FS.players).filter(([, m]) => m.displayRank != null).sort((a, b) => a[1].displayRank - b[1].displayRank);
const nr = Object.entries(FS.players).filter(([, m]) => m.displayRank == null);
ok(Object.keys(FS.players).length === 53 && ranked.length === 51 && nr.length === 2, 'data has 53 players, 51 ranked and 2 NR');
ok(ranked.map(([, m]) => m.displayRank).every((n, i) => n === i + 1), 'displayRank is 1..51 with no gaps');
ok(FS.meta && FS.meta.status === 'provisional' && FS.meta.showFeaturePlaceholder === false, 'meta is provisional and the placeholder flag is off');

const tagAt = html.indexOf('data/future-stars-2027.js?v=2026.12.10-1');
const appAt = html.indexOf('if(DATA_FAIL) throw');
ok(tagAt > 0 && appAt > tagAt, 'future-stars script tag is before the app script, ?v=2026.12.10-1');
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
ok(html.includes("font-family:'Lobster Two'") && html.includes('LobsterTwo-BoldItalic.woff2?v=2026.12.10-1'), 'banner loads Lobster Two from data/fonts');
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

const page = await ev(`(()=>{
  show('futures');
  const cards = [...document.querySelectorAll('#fsGrid .fs-entry')].sort((a,b) => (+a.style.order) - (+b.style.order));
  const f = FUTURE_STARS_2027.feature;
  const root = document.getElementById('fsFeature');
  const g = document.querySelector('#fsGrid [data-id="pb0ae48e"]');
  const t = document.querySelector('#fsGrid [data-id="p594ec5d"]');
  const hope = document.querySelector('#fsGrid [data-id="p4da2d2a"]');
  const textId = cards.map(c => c.dataset.id).find(id => {
    const w = WRITEUPS2027[id];
    return w && String(w.text||'').trim() && !(w.textLong && String(w.textLong).trim());
  });
  const textCard = document.querySelector('#fsGrid [data-id="'+textId+'"]');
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
    srch: root.querySelector('.fs-srch').textContent,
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
    textId,
    textP: textCard.querySelector('.fs-wu p').textContent,
    textWant: WRITEUPS2027[textId].text,
    textTag: textCard.querySelector('.fs-pending-tag').textContent,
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

ok(page.n === 53, 'page renders 53 entries', String(page.n));
ok(same(page.ranks, [...Array(51)].map((_, i) => String(i + 1)).concat(['NR', 'NR'])), 'ranks are 1..51 then two NR', page.ranks.join(','));
ok(page.ids[51] === 'pb0ae48e' && page.ids[52] === 'p594ec5d', 'NR order is Gamboa then Taira', page.ids.slice(51).join(','));
ok(page.left.length === 27 && page.right.length === 26 && page.left.every(n => n % 2 === 0) && page.right.every(n => n % 2 === 1),
  'even entries go left, odd entries go right', JSON.stringify({ L: page.left.length, R: page.right.length }));
ok(page.pill === 'PROVISIONAL' && page.rtxt === FS.meta.label && page.rsrc === PROV_SRC, 'provisional strip is the spec sentence plus the source note', JSON.stringify({ pill: page.pill, rtxt: page.rtxt, rsrc: page.rsrc }));
ok(page.kicker === FS.feature.kicker && page.title === FS.feature.title && page.byline === FS.feature.byline && page.factTitle === FS.feature.factboxTitle,
  'feature kicker, title, byline and fact-box title are unmodified');
ok(same(page.paras, page.wantP) && same(page.dts, page.wantL) && same(page.dds, page.wantV) && same(page.lis, page.wantS),
  'feature intro, fact box, narrative and sources match the file with no trimming',
  !same(page.paras, page.wantP) ? 'paras' : !same(page.dts, page.wantL) ? 'labels' : !same(page.dds, page.wantV) ? 'values' : 'sources');
ok(page.noteIn === false, 'feature.note is not page text');
ok(page.srch === 'Sources', 'sources list has a heading');
ok(page.gNr === 'NR' && page.gLab === 'Not on prospect lists' && page.tNr === 'NR', 'NR stars and the not-on-lists label', page.gLab);
ok(page.gCaps.includes('2026 · MINORS + MLB') && page.gCaps.includes('2025 · KBO (KOREA)') && page.gDash === '—' && page.gMlb && page.gAaa && page.gTot.length === 0,
  'Gamboa has 2026 AAA+MLB (no total row in CARDS.s) and 2025 KBO with an em dash', JSON.stringify({ caps: page.gCaps, dash: page.gDash, mlb: page.gMlb, aaa: page.gAaa, tot: page.gTot }));
ok(page.gP === page.gWant && page.gWant.length > 40 && page.gTag === 'Card-back text · long form pending' && page.gPendingCls !== 'yes',
  'Gamboa shows the approved card-back text', (page.gP || '').slice(0, 80));
ok(page.gChip.includes('KBO signee') && page.tChip.includes('NPB signee'), 'NPB/KBO signee chips', page.gChip.concat(page.tChip).join(' | '));
ok(page.tCaps.length === 1 && page.tCaps[0] === '2026 · NPB (JAPAN)', 'Taira shows only the 2026 NPB line', JSON.stringify(page.tCaps));
ok(same(page.hopeP, [page.hopeLong]) && page.hopeTag === false, 'Zyhir Hope long write-up is the textLong paragraph');
ok(page.textP === page.textWant && page.textTag === 'Card-back text · long form pending', 'card-back text is used with the pending tag', page.textId);
ok(page.ownDev === 'Birdland $5' && page.ownInName && !page.ownInWu && page.devPick === 'Birdland $5', 'De Vries stays, tagged Birdland $5 in the header', page.ownDev);
ok(page.ariaOwn === false, 'undrafted Arias has no draft tag');
ok(!page.ariaAge || page.ariaChips.includes('Age ' + page.ariaAge), 'age chip comes from BIO', JSON.stringify({ age: page.ariaAge, chips: page.ariaChips }));
ok(page.ariaTot.includes('MiLB total'), 'a hitter with a CARDS total row labels it MiLB total', JSON.stringify(page.ariaTot));
ok(page.photoN === 0 && page.npN === 0 && page.headshotN === 0 && page.noPhotoYet === false,
  'Future Stars tab has no .fs-photo, no headshot img, and no "No MLB photo yet"',
  JSON.stringify({ photoN: page.photoN, npN: page.npN, headshotN: page.headshotN, noPhotoYet: page.noPhotoYet }));
ok(page.headKids === 1 && page.headCols.split(/ (?![^()]*\))/).filter(Boolean).length === 1,
  '.fs-head is a single column so rank star, name and info take full width',
  JSON.stringify({ kids: page.headKids, cols: page.headCols }));
ok(page.holoBlend === 'color' && page.rkN === 53,
  'holo frame on the entry and rank star stay',
  JSON.stringify({ holo: page.holoBlend, rkN: page.rkN }));
ok(page.logos.length === 16 && page.logos[0].all && page.logos[0].on && same(page.logos.slice(1).map(b => b.club), ['NYY','TOR','TBR','BAL','BOS','CLE','CHW','MIN','DET','KCR','HOU','SEA','LAA','TEX','ATH']),
  'logo row is All plus the 15 AL clubs');
ok(page.logos.slice(1).every(b => (b.img.startsWith('data:') || b.abbr === b.club) && !/mlbstatic|team-logos/.test(b.img)), 'club buttons use LOGO data URIs or an abbreviation');
ok(page.teamLogoHits === 0 && page.draftBadges === 0 && page.roy === false && page.eta === false && page.proj === false, 'no team-logo hotlink, DRAFT badge, ROY board, ETA control, or projection table');
ok(/Future Stars/.test(page.bannerWords) && page.bannerImgs === 0, 'banner is our SVG wordmark');
ok(page.colDisplay === 'flex' && String(page.featCols) === '2' && page.cols.split(' ').length >= 2, 'desktop is two columns for entries and the feature', JSON.stringify({ cols: page.cols, col: page.colDisplay, feat: page.featCols }));
await shot('fs-desktop.png');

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
ok(filt.cleared === 53 && filt.sea > 0 && filt.sea < 53 && filt.all === 53 && filt.allOn, 'same logo again, or All, clears the filter', JSON.stringify({ cleared: filt.cleared, sea: filt.sea, all: filt.all }));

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
await sleep(200);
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
ok(mobile.mq && mobile.colDisplay === 'contents' && String(mobile.featCols) === '1' && mobile.n === 53, 'at 390px the magazine is one column', JSON.stringify(mobile));
ok(mobile.headCols.split(/ (?![^()]*\))/).filter(Boolean).length === 1, 'at 390px .fs-head is a single column', mobile.headCols);
ok(same(mobile.order, [...Array(53)].map((_, i) => i)), 'narrow layout reads in rank order', mobile.order.slice(0, 8).join(',') + '…');
await shot('fs-mobile.png');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

ok(mlbHeadshots.length === 0, 'Future Stars tab made no MLB headshot image request', mlbHeadshots.slice(0, 3).join(' | '));
ok(errs.length === 0, '0 console errors after the Future Stars checks', errs.slice(0, 4).join(' | '));
ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
