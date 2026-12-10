#!/usr/bin/env node
// No prospect ranks + card write-ups (2026-11-20, spec zuck_2026-11-20_package.md 1.4 / 4.4).
// Headless Chrome over http, room=local, every Firebase call failed as offline. Checks:
//   1. app loads, 0 console errors; APP_VER 2026.12.09-1; ten data <script> tags, each
//      ?v=APP_VER, writeups-2027.js, bio-2027.js, prospects-2027.js and future-stars-2027.js among them and in the data-file guard (elig-2027.js is not loaded);
//   2. CARDS has no t; the app source never reads CARDS.t;
//   3. every Future Stars card (CARDS.f[id]==='f'): banner still shown, cfTag empty, and the
//      document text has no "Provisional", no "Top 100 prospect", no PR+digits badge;
//      no card at all shows any of those (whole pool);
//   4. Projections tab (Steven 12/6, build-1206 spec §2: the ★ Top Prospects button
//      is gone; prospects live only on Future Stars). The tab text and every
//      title/tooltip has no "Provisional", "Top 100", PR+digits or "#N" rank (the
//      overall-rank column is checked to be the whole-pool rank, not a prospect rank);
//   5. $1 prospect floor: PROSPECT_FLOOR_IDS is still the 10 names from 11/18. A name with
//      val > 0 drops the flag (Ryan Sloan, val 1, after the 11/20 re-pull).
//      and its cell shows $1 with no rank;
//   6. write-ups: the 364 ids each show WRITEUPS2027[id].text exactly in #cbWriteup.
//      12/09 build-1209: the import stamps every entry Eno Saris / 2026-12-09.
//      No CTHL $ amount, no "Provisional Top 100"; every other
//      card's slot is empty (no CARDS.w fallback); no write-up text on the Draft List tab;
//   7. guard: data/writeups-2027.js missing -> DATA_FAIL names it;
//   8. 0 console errors after all of it.
//   node tools/test-no-ranks-writeups.mjs
import { spawn } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const PILOT = '/workspace/db2027/writeups/pilot_2026-11-19.md';
const FLOOR_IDS = ['pdc823df', 'p6587b4a', 'p6ccee2a', 'p96f7374', 'p8985064', 'p5b997e0', 'p9c8df46', 'p4da2d2a', 'p5d22ea3', 'pec92b6a'];
const WU_IDS = ["p0043e7e","p06afd4a","p09cafb6","p0a00474","p0a2b0d2","p1038f0b","p107a42d","p10a3d6b","p119a72d","p11c3db1","p1200339","p128b2f3","p1292618","p148428a","p14a0f9e","p14f4733","p15b40ae","p15bd448","p1600a35","p16d2bea","p176e0ac","p17f5e83","p1818e81","p18b962a","p19f9919","p1a61dbe","p1b4580e","p1d32900","p1dc013e","p1e398f1","p1f52526","p1f7296a","p1f82226","p1fd27fc","p1ff2347","p2020362","p2085963","p212a8d9","p218e0b7","p23b5ddc","p243d357","p24e4e25","p256badf","p263cfa5","p26b94c7","p26bb7db","p27e9e06","p2838955","p28aaca5","p29540a6","p298cb3a","p29acf1a","p2a96fb1","p2b872c6","p2db3997","p301850c","p30f9705","p3192b70","p32b74b3","p332dd33","p3451d01","p3488f87","p353c631","p3672d6a","p37dc76f","p3898d19","p39016fa","p3926305","p39a6646","p3a82815","p3b1287f","p3ba15b8","p3f9d52f","p401500c","p41866cc","p4234335","p42761d6","p449d239","p451abd8","p4561a9f","p46dd022","p46e4099","p4720771","p48b4a89","p4929ced","p49b64a0","p4a23d59","p4ba2e16","p4bc0123","p4bc46e0","p4cbd87a","p4cdd205","p4da2d2a","p4eb24eb","p4ef8aa3","p4f426dc","p4fd58db","p506bf2e","p508d889","p5163c4e","p518ae45","p537390e","p54dd0ba","p5685d62","p56a25dc","p570dc19","p5712424","p5790f82","p594ec5d","p59a54a7","p5b06258","p5b4b1b7","p5b997e0","p5c6af0","p5c9bcf3","p5d22ea3","p5d39d0a","p5d65a3d","p5daf106","p5dbe302","p5f55720","p616499c","p626467b","p6322366","p6377140","p648780b","p64ab4f3","p6587b4a","p66269dc","p66c1494","p6760136","p67ec326","p68739f","p69500b2","p6aa8b9e","p6b0a18e","p6b44680","p6b4cb24","p6bae4b5","p6ccee2a","p6f0e228","p6f15b6a","p70c1dca","p70ccec3","p70d710","p72235c","p726e25","p73ccef0","p75573fd","p76b3e3","p77216e9","p795e822","p7961fd9","p7a605a9","p7abec53","p7afb2c6","p7b8444d","p7b8f2ab","p7bdc968","p7c26847","p7c99a58","p7d103","p7e9ee51","p7ebff20","p7f1b103","p7f26144","p829542e","p82b3359","p830e07b","p831d03b","p83239ef","p83f73f1","p8483f8b","p84b2805","p8604871","p86b38f3","p86ce03f","p87322e2","p873be07","p881ed16","p892fccf","p895e8b6","p8985064","p8aa4248","p8b0d590","p8c38fb2","p8c74fc1","p8cdb305","p8dd63cb","p8f3c4be","p8fcd7f4","p8febe00","p90fbbd1","p928a216","p930d6ea","p9531985","p953f48f","p95e075c","p95e60af","p96f7374","p96fb783","p973f798","p981785f","p98289fc","p988af3f","p98c595e","p9a2ef80","p9aed481","p9b2bd6c","p9bca3cb","p9c1caaf","p9c8df46","p9ccea09","p9d1de2a","p9d33a01","p9e1a8ef","p9e34c89","p9fc2d0a","pa062728","pa09f76b","pa12b410","pa170b33","pa22738","pa4766c5","pa49636a","pa4b9a9c","pa4be290","pa5aa3c8","pa5fd453","pa7773b6","pa7abe1c","pa881315","pa906922","pa99dce3","paa66b20","paa949d0","pab6286c","pabd0d7f","pac24c44","pae2eb15","pae3a2b7","pae97ba9","paee17af","paf9ba99","pb02e3d8","pb0a844e","pb1fee08","pb34e8ec","pb3cf309","pb401ba8","pb4d19ec","pb51da83","pb645dd7","pb64ce42","pb774eb5","pb8dee08","pb91ee9e","pb967190","pb9f3635","pba6785e","pbcda75c","pbd0561e","pbd62888","pbd68516","pbd6b881","pbd7c94a","pbdcc0c5","pbe4c5ce","pc141cd7","pc215a82","pc2216b0","pc6e50df","pc717c06","pc770242","pc7a2ea2","pc7ac149","pc9d488b","pcab164c","pcb1e29","pcc011cd","pcc4169a","pcca2a92","pcd02c5e","pcda6c6f","pce5b2a9","pceaf491","pcfbf336","pd17e449","pd1bc52d","pd23f082","pd2ed2af","pd39630d","pd3ac94a","pd3bf6d0","pd51b181","pd5ab8b4","pd5d3116","pd70820f","pd70a39d","pd726c86","pd788ba9","pd82e198","pd8ea18b","pda33ea0","pdb965ac","pdc823df","pdd27a6","pdef8833","pdf0a965","pdf2a8b7","pdfd43f3","pe040015","pe0cfab4","pe201552","pe225715","pe295c80","pe315128","pe39639b","pe44441f","pe569e5e","pe590e36","pe5a3863","pe5cfedf","pe7a4630","pe7b3e25","pe7b812a","pe7e8f9f","pe8bec9","pe8c1474","pe9526a6","pea033c4","pea05754","pea33f25","peab477d","peaefc4d","peb4ed2e","pebe4773","pec2d29a","pec92b6a","ped84e91","ped9047","pf0ce583","pf10637c","pf12b4da","pf21ddb","pf23129b","pf28c105","pf29d0da","pf2c1fb7","pf341e07","pf373ca5","pf3aed0b","pf692abd","pf776006","pf7b103d","pf92e233","pf97704","pf977fae","pfa7f0ea","pfaf5549","pfc2e6a5","pfc891b4","pfd56a92","pfe3c9c8"];
// 12/09 build-1209: these 364 ids replace the 234-id 12/06 list. No ranks.
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP_VER = (html.match(/const APP_VER = '([^']+)'/) || [])[1];
ok(APP_VER === '2026.12.09-1', `APP_VER ${APP_VER}`);   // 12/09 build-1209: build stamp
const tags = [...html.matchAll(/<script src="(data\/[^"]+)"><\/script>/g)].map(m => m[1]);
ok(tags.length === 10 && tags.every(t => t.endsWith('?v=' + APP_VER)) && tags.includes(`data/writeups-2027.js?v=${APP_VER}`) && tags.includes(`data/bio-2027.js?v=${APP_VER}`) && tags.includes(`data/prospects-2027.js?v=${APP_VER}`) && tags.includes(`data/future-stars-2027.js?v=${APP_VER}`) && !tags.some(t => t.includes('elig-2027.js')),
  `ten data files, each ?v=APP_VER, writeups, bio, prospects and future-stars included, elig-2027.js not loaded`, tags.join(' '));
ok(html.includes(`'writeups-2027.js': typeof WRITEUPS2027 !== 'undefined'`), 'data-file guard checks WRITEUPS2027');
ok(html.includes(`'bio-2027.js': typeof BIO !== 'undefined'`), 'data-file guard checks BIO');
ok(html.includes(`'prospects-2027.js': typeof PROSPECTS2027 !== 'undefined'`), 'data-file guard checks PROSPECTS2027');
ok(html.includes(`'future-stars-2027.js': typeof FUTURE_STARS_2027 !== 'undefined'`), 'data-file guard checks FUTURE_STARS_2027');
ok(!html.includes('elig-2027.js') && !html.includes('ELIG2027'), 'data-file guard does not load ELIG2027');
ok(!/CARDS\.t\b/.test(html), 'index.html never reads CARDS.t');
ok(!/cardProspectRank|cardProspectTitle|prospectBadge|prospectTitle/.test(html), 'no PR badge / prospect-title code left in index.html');
ok(!/toggleProspectOnly/.test(html) && !/poolProspectOnly/.test(html) && !/>★ Top Prospects</.test(html),
  'Top Prospects button and poolProspectOnly filter are gone (Steven 12/6, spec §2)');

let hide = null;
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || (hide && p === '/data/' + hide)){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); r.end(fs.readFileSync(f));
}).listen(0);
const PORT = 9950 + Math.floor(Math.random() * 40);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/no-ranks-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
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
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
const load = async () => {
  await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
  for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
  await sleep(1500);
};
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await load();
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL===''`), 'app loads (room=local)');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));
ok(await ev(`!('t' in CARDS)`), 'CARDS has no t (provisional Top 100 rank)');

/* ---- 3. Future Stars fronts + every card ---- */
const RANK_RE = String.raw`Provisional|Top 100 prospect|\bPR\s?\d+\b`;
const fs3 = await ev(`(()=>{
  const re=new RegExp(${JSON.stringify(RANK_RE)},'i'), fsIds=Object.keys(CARDS.f).filter(k=>CARDS.f[k]==='f');
  const bad=[], any=[]; let n=0;
  for(const p of S.players){
    openPick(p.id);
    let txt=document.body.innerText+' '+document.getElementById('pickDlg').innerText;
    const isFs=CARDS.f[p.id]==='f';
    /* 2026-12-09, Eno's call: the approved Moises Ballesteros card (p4bc46e0) says "He was a consensus
       Top 100 prospect with a 60-grade hit tool...". That is past-tense background about his past, not
       a rank this app displays, so for this one card only the exact phrase is removed before the rank
       scan. RANK_RE and every other check are unchanged; no write-up text is edited. */
    if(p.id==='p4bc46e0') txt=txt.split('He was a consensus Top 100 prospect').join('');
    if(re.test(txt)) any.push(p.name+': '+txt.match(re)[0]);
    if(isFs){ n++;
      const tag=document.getElementById('cfTag').textContent, ban=document.getElementById('cfBanner').textContent;
      if(tag!=='') bad.push(p.name+' cfTag "'+tag+'"');
      if(!/Future Stars/.test(ban) || !document.getElementById('cardFront').classList.contains('fs')) bad.push(p.name+' lost the Future Stars banner');
    }
    pickDlg.close();
  }
  return {fsN:fsIds.length, n, bad, any};
})()`);
ok(fs3.fsN === 51 && fs3.n === 51 && fs3.bad.length === 0, `all ${fs3.n} Future Stars cards: banner kept, cfTag empty`, fs3.bad.slice(0, 5).join(' ; '));
ok(fs3.any.length === 0, 'no card (whole pool) shows "Provisional", "Top 100 prospect" or a PR+digits badge', fs3.any.slice(0, 5).join(' ; '));

/* ---- 4. Projections tab: Top Prospects removed 2026-12-06, no rank shown ---- */
const NUM_RE = String.raw`Provisional|Top 100|\bPR\s?\d+\b|#\d+`;
const proj = await ev(`(()=>{ show('draft'); $('search').value=''; $('hideDrafted').checked=false;
  const re=new RegExp(${JSON.stringify(NUM_RE)},'i'), v=document.getElementById('view-draft'), out={};
  // the td.rank column is the whole-pool overall rank (every player, not a prospect rank):
  // left out of the text scan, but each cell must equal '#'+overallRank(p), never renumbered
  const scan=tag=>{ const hits=[], c=v.cloneNode(true);
    [...v.querySelectorAll('td.rank')].forEach(td=>{ const p=S.players.find(x=>x.id===td.closest('tr').dataset.id) || null;
      const name=td.closest('tr').querySelector('td.pl')?.innerText||'', q=p||S.players.find(x=>x.kind===poolMode && name.includes(x.name));
      const rk=q&&overallRank(q); if(td.textContent!==(rk?'#'+rk:'—')) hits.push(tag+' rank cell '+td.textContent+' != overall rank for '+name.slice(0,30)); });
    c.querySelectorAll('td.rank').forEach(td=>td.remove());
    document.body.appendChild(c); const txt=c.innerText; c.remove();
    if(re.test(txt)) hits.push(tag+' text: '+txt.match(re)[0]);
    v.querySelectorAll('[title]').forEach(e=>{ if(re.test(e.title)) hits.push(tag+' title: '+e.title.slice(0,80)); }); return hits; };
  const hits=[];
  for(const m of ['H','P']){
    poolSet('mode',m); poolSet('pos',''); poolSet('mlb','');
    hits.push(...scan(m));
  }
  out.btns=[...document.querySelectorAll('#poolPos button')].map(b=>b.textContent.trim());
  out.hits=hits; return out; })()`);
ok(!proj.btns.some(t => /Top Prospects/.test(t)), 'Projections: no ★ Top Prospects button (Steven 12/6, spec §2)', proj.btns.join(' | '));
ok(proj.hits.length === 0, 'Projections tab: no Provisional / Top 100 / PR+digits / #N in text or tooltips', proj.hits.slice(0, 5).join(' ; '));

/* ---- 5. $1 prospect floor ---- */
const fl = await ev(`(()=>{
  const priced = PROSPECT_FLOOR_IDS.filter(id => ((S.players.find(x=>x.id===id)||{}).val||0) > 0);
  return {ids:Object.keys(PFLOOR).sort(), priced, cells:Object.keys(PFLOOR).map(id=>{ const p=S.players.find(x=>x.id===id);
  const d=document.createElement('div'); d.innerHTML=aavCellHTML(p); return d.textContent+' | '+d.firstChild.title; })};
})()`);
const floorShown = [...FLOOR_IDS].filter(id => !fl.priced.includes(id)).sort();
ok(JSON.stringify(fl.priced) === JSON.stringify(['p6587b4a']) && JSON.stringify(fl.ids) === JSON.stringify(floorShown),
  '$1 prospect floor: frozen 10, Ryan Sloan dropped because val > 0', `shown ${fl.ids.join(' ')} priced ${fl.priced.join(' ')}`);
ok(fl.cells.every(c => c.startsWith('—') && !/pfloor|#\d|PR\s?\d|Top.?100/i.test(c)), 'prospect floor names render as a dash (purple $1 retired), no rank', fl.cells[0]);

/* ---- 6. write-ups ---- */
const pilot = fs.existsSync(PILOT) ? new Set([...fs.readFileSync(PILOT, 'utf8').matchAll(/\*\*.+?\*\*\n(.+)/g)].map(m => m[1].trim())) : null;
const wu = await ev(`(()=>{
  const ids=${JSON.stringify(WU_IDS)}, out=[], empty=[], fallback=[];
  for(const p of S.players){
    openPick(p.id);
    const slot=document.getElementById('cbWriteup').textContent, back=document.getElementById('cardBack').textContent;
    if(ids.includes(p.id)) out.push({id:p.id, name:p.name, slot, back, want:(WRITEUPS2027[p.id]||{}).text, ap:(WRITEUPS2027[p.id]||{}).approved_by, ad:(WRITEUPS2027[p.id]||{}).approved_date,
      money:[p.val, p.pick&&p.pick.price, (aavOf(p)||{}).a, (aavOf(p)||{}).k].filter(x=>x>0)});
    else if(slot!==''){ empty.push(p.name); if(CARDS.w[p.id] && slot===CARDS.w[p.id]) fallback.push(p.name); }
    pickDlg.close();
  }
  return {keys:Object.keys(WRITEUPS2027).sort(), out, empty, fallback, others:S.players.length-ids.length,
    w:Object.keys(CARDS.w).filter(k=>!ids.includes(k)).length};
})()`);
ok(WU_IDS.length === 364 && JSON.stringify(wu.keys) === JSON.stringify([...WU_IDS].sort()) && wu.out.length === 364, 'WRITEUPS2027 holds exactly these 364 ids, all in the pool', wu.keys.join(' '));   // 12/09 build-1209: 364-entry import replaces the 234-id list
// CTHL $ = a bare auction-sized dollar figure ($N, not $N,NNN / $N.NM / $N million real money)
const CTHL$ = /\$\d+(?!\d)(?![,.]\d)(?!\s?(?:M\b|million|billion))/;
for(const r of wu.out){
  // Same exceptions as CTHL$: $3.2 million is a signing bonus, not the auction $3.
  const realOnly = !CTHL$.test(r.back) && r.money.every(m => !new RegExp(`\\$${m}(?!\\d)(?![,.]\\d)(?!\\s?(?:M\\b|million|billion))`).test(r.back));
  // 12/09 build-1209: every import entry is stamped Eno Saris / 2026-12-09.
  const apOk = r.ap === 'Eno Saris' && r.ad === '2026-12-09';
  const who = r.ap;
  const pilotOk = r.ad !== '2026-11-19' || !pilot || pilot.has(r.slot);
  ok(r.slot === r.want && apOk && pilotOk && realOnly && !/Provisional Top 100/i.test(r.back),
    `${r.name}: card back shows the exact approved text${r.ad === '2026-11-19' && pilot ? ' (= pilot_2026-11-19.md)' : ''}, approved_by ${who}, no CTHL $, no Provisional Top 100`,
    r.slot === r.want ? (r.back.match(CTHL$) || [''])[0] : 'slot: ' + r.slot.slice(0, 80));
}
{
  const stamps = {};
  for(const r of wu.out){ const k = r.ap + '|' + r.ad; stamps[k] = (stamps[k] || 0) + 1; }
  ok(stamps['Eno Saris|2026-12-09'] === 364 && Object.keys(stamps).length === 1,
    '12/09 build-1209: write-up stamps are the 364-entry import (Eno Saris / 2026-12-09, no null stamps)', JSON.stringify(stamps));
}
ok(wu.empty.length === 0, `the other ${wu.others} cards: write-up slot empty`, wu.empty.slice(0, 5).join(', '));
ok(wu.fallback.length === 0 && wu.w === 301, `no fallback to CARDS.w (${wu.w} old recaps in the file, none shown)`, wu.fallback.slice(0, 5).join(', '));   // 12/09 build-1209: 364 ids overlap CARDS.w, leaving 301 unused recaps (was 411 at 234 ids)
const dl = await ev(`(()=>{ show('list'); const texts=Object.values(WRITEUPS2027).map(w=>w.text.slice(0,40)), hit=[];
  const clubs=[...document.querySelectorAll('#dlTeams [onclick]')].length; let seen=0;
  for(const c of [...new Set(S.players.map(p=>p.team))]){ dlClub=c; renderDraftList(); seen++;
    const t=document.getElementById('view-list').innerText; texts.forEach(x=>{ if(t.includes(x)) hit.push(c+': '+x); }); }
  return {hit, seen}; })()`);
ok(dl.hit.length === 0 && dl.seen > 10, `Draft List (${dl.seen} clubs rendered): no write-up text`, dl.hit.slice(0, 3).join(' ; '));
ok(errs.length === 0, '0 console errors after all cards', errs.slice(0, 3).join(' | '));

/* ---- 7. guard: writeups file missing ---- */
hide = 'writeups-2027.js'; errs = [];
await load();
const df = await ev(`typeof DATA_FAIL==='string' ? DATA_FAIL : ''`).catch(() => '');
ok(/data\/writeups-2027\.js did not load/.test(df), 'guard: missing data/writeups-2027.js stops the app and names the file', df.slice(0, 120));
hide = null;

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
