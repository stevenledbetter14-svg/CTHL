#!/usr/bin/env node
// Card-back info bar + 1987 Topps layout (2026-11-28). Headless Chrome,
// ?room=local, Firebase failed as offline. Checks data/bio-2027.js on the bar,
// the chamfered frame, the four notch triangles, the upright write-up, and
// that fonts come from data/fonts. $ inside an approved write-up is allowed.
//   node tools/test-card-bio.mjs
import { spawn } from 'child_process';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire('/home/box/.local/lib/node_modules/');
const WebSocket = require('ws');

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
let fails = 0;
const ok = (c, msg, extra = '') => { if(!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  — ' + extra : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ctype = f => f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : 'text/html';

const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if(p === '/favicon.ico'){ r.writeHead(204); r.end(); return; }
  const f = path.join(ROOT, path.normalize(p === '/' ? '/index.html' : p));
  if(!f.startsWith(ROOT) || !fs.existsSync(f)){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': ctype(f) }); r.end(fs.readFileSync(f));
}).listen(0);
const PORT = 9970 + Math.floor(Math.random() * 20);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/card-bio-${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
let pages; for(let i = 0; i < 60; i++){ try{ pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if(pages.find(t => t.type === 'page')) break; }catch(e){} await sleep(200); }
const ws = new WebSocket(pages.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0; const pend = {}; let errs = []; let writes = [];
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', m => { const d = JSON.parse(m);
  if(d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if(d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error ' + d.params.args.map(a => a.value || a.description).join(' '));
  if(d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log ' + d.params.entry.text);
  if(d.method === 'Fetch.requestPaused'){
    const u = d.params.request.url, method = d.params.request.method || 'GET';
    if(/firebaseio\.com/.test(u)){
      if(method !== 'GET') writes.push(method + ' ' + u);
      send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'InternetDisconnected' });
    } else send('Fetch.continueRequest', { requestId: d.params.requestId });
  }
});
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result.result.value; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/index.html?room=local` });
for(let i = 0; i < 40; i++){ await sleep(200); if(await ev(`document.readyState==='complete'`).catch(() => false)) break; }
await sleep(1200);
ok(await ev(`typeof S!=='undefined' && S.players.length>600 && DATA_FAIL==='' && typeof BIO==='object'`), 'app loads with BIO (room=local)');
ok(errs.length === 0, '0 console errors on load', errs.slice(0, 3).join(' | '));

const res = await ev(`(async()=>{
  const norm = s => String(s||'').replace(/\\s+/g,' ').trim();
  const line = (b, pairs) => pairs.filter(([,k]) => b && b[k] != null && String(b[k]) !== '').map(([lab,k]) => lab+': '+b[k]).join(' ');
  const L1 = [['HT','ht'],['WT','wt'],['AGE','age'],['BATS','bats'],['THROWS','throws'],['DRFT','drft']];
  const L2 = [['ACQ','acq'],['BORN','born'],['HOME','home']];
  const expect = b => ({ l1: line(b, L1), l2: line(b, L2) });
  const badPurple = c => {
    const m = String(c||'').match(/rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?/);
    if(!m) return false;
    const r=+m[1], g=+m[2], b=+m[3], a=m[4]==null?1:+m[4];
    if(a===0) return false;
    // 2026-12-06 Topps stock #d2c6a4, warm panel #d5d4c8, and cream #f3eed4
    // all have g<r. Purple means blue leads both other channels.
    return b>150 && r>90 && g<r && b>r && b>g;
  };
  const props=['color','backgroundColor','borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','outlineColor'];
  const purplesOf = () => {
    const dlg=document.getElementById('pickDlg'), out=[];
    [dlg, ...dlg.querySelectorAll('*')].forEach(el=>{
      for(const pseudo of ['', '::before', '::after']){
        const cs=getComputedStyle(el, pseudo||null);
        for(const prop of props){
          const c=cs[prop];
          if(badPurple(c)) out.push((el.id||el.className||el.tagName)+pseudo+' '+prop+' '+c);
        }
      }
    });
    return out.slice(0, 6);
  };
  const verts = sel => {
    const el=document.querySelector(sel);
    const cs=getComputedStyle(el);
    const cp=(cs.clipPath && cs.clipPath!=='none') ? cs.clipPath : (cs.webkitClipPath||'');
    const m=String(cp).match(/^polygon\\((.*)\\)$/);
    return { n: m ? m[1].split(',').length : 0, cp: String(cp).slice(0, 80) };
  };
  const open = id => {
    const p=S.players.find(x=>x.id===id);
    openPick(p.id); fitCardBanner();
    const back=document.getElementById('cardBack');
    const bio=document.getElementById('cbBio');
    const lines=[...bio.children].map(d=>norm(d.textContent));
    const wu=document.getElementById('cbWriteup');
    const cs=getComputedStyle(wu);
    const nm=document.getElementById('cbName');
    const ban=nm.closest('.cb-ban').getBoundingClientRect();
    const kids=[...nm.children].map(k=>k.getBoundingClientRect());
    const left=Math.min(...kids.map(r=>r.left)), right=Math.max(...kids.map(r=>r.right));
    const body=back.querySelector('.cb-body').getBoundingClientRect();
    const info=back.querySelector('.cb-info').getBoundingClientRect();
    const tris=[...back.querySelectorAll('.cb-tri')].map(el=>{
      const r=el.getBoundingClientRect();
      const mid=(r.top+r.bottom)/2;
      // 30×32 triangles centered on the 16px gap overlap the boxes beside them.
      const top=Math.abs(mid-(ban.bottom+body.top)/2)<6;
      const bot=Math.abs(mid-(body.bottom+info.top)/2)<6;
      const outerL=Math.abs(r.left-body.left)<=6;
      const outerR=Math.abs(r.right-body.right)<=6;
      return { top, bot, outerL, outerR, ok: (top||bot) && (outerL||outerR) && !(top&&bot) && !(outerL&&outerR) };
    });
    const rest=back.textContent.replace(wu.textContent,'');
    const wt=wu.textContent;
    return {
      id, name: p.name,
      lines, want: expect(BIO[id]||null),
      hasBio: !!BIO[id],
      banner: nm.textContent,
      pos: (p.name+(dispElig(p)?' • '+dispElig(p):'')).toUpperCase(),
      centered: kids.length>0 && Math.abs((left+right)/2 - (ban.left+ban.right)/2) <= 4,
      oneLine: kids.length>0 && kids.every(r=>r.height<40) && (Math.max(...kids.map(r=>r.bottom))-Math.min(...kids.map(r=>r.top)))<42 && getComputedStyle(nm).whiteSpace==='nowrap' && getComputedStyle(nm).flexWrap==='nowrap',
      wuFont: parseFloat(cs.fontSize), wuStyle: cs.fontStyle, wuFamily: cs.fontFamily, wuText: wt, wuLong: wu.classList.contains('long'),
      notes: /PLAYER NOTES/i.test(back.textContent),
      dollar: rest.includes('$') || bio.textContent.includes('$'),
      purple: purplesOf(),
      tris, triN: tris.length,
      align: Math.abs(ban.left-body.left)<=1 && Math.abs(ban.right-body.right)<=1 && Math.abs(info.left-body.left)<=1 && Math.abs(info.right-body.right)<=1,
      polys: { ban: verts('#cardBack .cb-ban .o'), body: verts('#cardBack .cb-body .o'), info: verts('#cardBack .cb-info .o') },
      dlgW: document.getElementById('pickDlg').getBoundingClientRect().width,
      cthl: (back.querySelector('.cb-info .bdg')||{}).textContent || ''
    };
  };
  const bioBad=[];
  for(const [pid,b] of Object.entries(BIO)){
    if(JSON.stringify(b).includes('$')) bioBad.push(pid+' $');
    for(const v of Object.values(b)) if(typeof v!=='string' && typeof v!=='number') bioBad.push(pid+' '+typeof v);
  }
  const cam=open('pabd0d7f');
  await document.fonts.ready;
  const br=open('p298cb3a'), jazz=open('pd39630d');
  const longP=S.players.find(p=>WRITEUPS2027[p.id] && WRITEUPS2027[p.id].text && WRITEUPS2027[p.id].text.length>900);
  let longestP=null, longestLen=0;
  for(const p of S.players){
    const t=WRITEUPS2027[p.id] && WRITEUPS2027[p.id].text;
    if(t && t.length>longestLen){ longestLen=t.length; longestP=p; }
  }
  // 12/10 build-1210: every pool player has a card. Temporarily delete one
  // WRITEUPS2027 entry in this page context so the empty-slot path is still checked.
  const noneP=S.players.find(p=>WRITEUPS2027[p.id] && WRITEUPS2027[p.id].text);
  const noneSaved=noneP?WRITEUPS2027[noneP.id]:null;
  if(noneP) delete WRITEUPS2027[noneP.id];
  const long=longP?open(longP.id):null;
  const longest=(!longP && longestP)?open(longestP.id):null;
  const none=noneP?open(noneP.id):null;
  if(noneP) WRITEUPS2027[noneP.id]=noneSaved;
  const dollar=[];
  for(const p of S.players){
    cardBack(p);
    const back=document.getElementById('cardBack');
    const wt=document.getElementById('cbWriteup').textContent;
    const rest=back.textContent.replace(wt,'');
    if(rest.includes('$') || document.getElementById('cbBio').textContent.includes('$')) dollar.push(p.name);
    if(/PLAYER NOTES/i.test(back.textContent)) dollar.push(p.name+' notes');
  }
  const noBio=S.players.find(p=>!BIO[p.id]);
  let emptyBar=null;
  if(noBio){ openPick(noBio.id); emptyBar={ name:noBio.name, bio:document.getElementById('cbBio').textContent.trim(), cthl:(document.querySelector('#cardBack .bdg')||{}).textContent||'' }; }
  await document.fonts.ready;
  const faces=[...document.fonts].map(f=>({family:f.family,status:f.status,style:f.style,weight:String(f.weight)}));
  const urls=performance.getEntriesByType('resource').map(e=>e.name);
  return { cam, br, jazz, long, longest, longestLen, none, bioBad, bioN: Object.keys(BIO).length, dollar, faces, urls, emptyBar,
    fontCheck: {
      archivo: document.fonts.check('800 30px Archivo'),
      archivoIt: document.fonts.check('italic 900 24px Archivo'),
      barlow: document.fonts.check('500 18px Barlow'),
      cond: document.fonts.check("700 19px 'Barlow Condensed'")
    } };
})()`);

const same = (row, label) => {
  ok(row && row.lines[0] === row.want.l1 && (row.lines[1] || '') === row.want.l2 && row.lines.length === (row.want.l2 ? 2 : 1),
    `${label}: info bar text equals BIO`, JSON.stringify({ got: row && row.lines, want: row && row.want }));
  ok(row.banner === row.pos, `${label}: banner is NAME • POS`, row.banner + ' vs ' + row.pos);
  ok(row.centered && row.oneLine, `${label}: banner text centered on one line`, `centered ${row.centered} oneLine ${row.oneLine}`);
  ok(!row.notes, `${label}: no PLAYER NOTES`);
  ok(!row.dollar, `${label}: no $ outside the write-up`);
  ok(row.purple.length === 0, `${label}: no purple`, row.purple.join(' | '));
  ok(row.triN === 4 && row.tris.every(t => t.ok), `${label}: 4 triangles, each in a corner notch`, JSON.stringify(row.tris));
  ok(row.align, `${label}: banner, body and info bar share the outer edge`);
  ok(row.polys.ban.n > 4 && row.polys.body.n > 4 && row.polys.info.n > 4, `${label}: banner, body and info bar are chamfered polygons`, JSON.stringify(row.polys));
  ok(row.cthl.trim() === 'CTHL', `${label}: CTHL end cap`, row.cthl);
};
ok(res.bioBad.length === 0 && res.bioN > 600, `BIO values are strings or numbers and contain no $ (${res.bioN} rows)`, res.bioBad.slice(0, 4).join(', '));
same(res.cam, 'Caminero');
ok(res.cam.lines[0] === `HT: 6'1" WT: 220 AGE: 23 BATS: RIGHT THROWS: RIGHT` && res.cam.lines[1] === 'ACQ: Trade from CLE 2021 BORN: 7-5-03, SANTO DOMINGO, D.R.' && !/DRFT:|HOME:/.test(res.cam.lines.join(' ')),
  'Caminero bar is the known line, with no DRFT and no HOME', JSON.stringify(res.cam.lines));
same(res.br, 'Brown');
ok(res.br.lines[0] === `HT: 6'2" WT: 220 AGE: 28 BATS: RIGHT THROWS: RIGHT DRFT: HOU RD 5, 2019` && res.br.lines[1] === 'ACQ: Drafted 2019 BORN: 8-29-98, DETROIT, MI HOME: SAINT CLAIR SHORES, MI',
  'Brown bar carries DRFT, ACQ and HOME', JSON.stringify(res.br.lines));
same(res.jazz, 'Chisholm');
ok(!/ACQ:|DRFT:|HOME:/.test(res.jazz.lines.join(' ')) && /BORN: 2-1-98, NASSAU, BAHAMAS/.test(res.jazz.lines.join(' ')),
  'Chisholm hides blank ACQ, DRFT and HOME', JSON.stringify(res.jazz.lines));
ok(res.cam.wuStyle === 'normal' && res.cam.wuFont === 18 && /Barlow/.test(res.cam.wuFamily) && !res.cam.wuLong, 'write-up is upright Barlow 18px', `${res.cam.wuStyle} ${res.cam.wuFont} ${res.cam.wuFamily}`);
if(res.long){
  ok(res.long.wuLong && res.long.wuFont === 17 && res.long.wuStyle === 'normal', 'write-up over 900 characters is 17px', `${res.long.name} ${res.long.wuFont} long ${res.long.wuLong}`);
} else {
  ok(res.longest && !res.longest.wuLong && res.longest.wuFont === 18 && res.longest.wuStyle === 'normal',
    `longest .text (${res.longestLen} chars, ${res.longest && res.longest.name}) renders at normal size; 17px branch not exercised by current data`,
    res.longest && `${res.longest.name} ${res.longest.wuFont} long ${res.longest.wuLong}`);
}
ok(res.none && res.none.wuText === '', 'a player with no write-up shows no write-up text', res.none && res.none.name);
ok(res.dollar.length === 0, `no $ and no PLAYER NOTES on any back (${res.dollar.length} bad)`, res.dollar.slice(0, 5).join(', '));
ok(Math.abs(res.cam.dlgW - 1240) < 1.5, 'popup width is 1240 at a 1400px viewport', String(res.cam.dlgW));
const fam = s => res.faces.filter(f => f.family.replace(/['"]/g, '') === s);
ok(res.fontCheck.archivo && res.fontCheck.barlow && res.fontCheck.cond && fam('Archivo').some(f => f.status === 'loaded') && fam('Barlow').every(f => f.status === 'loaded') && fam('Barlow Condensed').every(f => f.status === 'loaded'),
  'Archivo, Barlow and Barlow Condensed loaded', JSON.stringify({ check: res.fontCheck, faces: res.faces }));
const fontReqs = res.urls.filter(u => /fonts\/|fonts\.google|gstatic/.test(u));
ok(fontReqs.some(u => /data\/fonts\/Archivo/.test(u)) && fontReqs.some(u => /data\/fonts\/Barlow/.test(u)) && !fontReqs.some(u => /fonts\.googleapis|fonts\.gstatic/.test(u)),
  'fonts load from data/fonts, not a font CDN', fontReqs.filter(u => /google|gstatic|data\/fonts/.test(u)).slice(0, 8).join(' '));
ok(!res.emptyBar || (res.emptyBar.bio === '' && res.emptyBar.cthl.trim() === 'CTHL'), 'a player with no BIO row shows only the CTHL cap', JSON.stringify(res.emptyBar));

const deskGap = await ev(`(()=>{
  openPick('pd3bf6d0'); fitCardBanner();
  const n1=document.querySelector('#cbName .n1').getBoundingClientRect();
  const n2=document.querySelector('#cbName .n2').getBoundingClientRect();
  return { gap: +(n2.left - n1.right).toFixed(2), banner: document.getElementById('cbName').textContent };
})()`);
ok(deskGap.gap >= 3, 'desktop: banner position span has a visible gap after the name', JSON.stringify(deskGap));

const deskTris = await ev(`(()=>{
  openPick('pd3bf6d0'); fitCardBanner();
  const back=document.getElementById('cardBack');
  const boxes=['.cb-ban','.cb-body','.cb-info'].map(s=>back.querySelector(s).getBoundingClientRect());
  const tris=[...back.querySelectorAll('.cb-tri')].map(el=>el.getBoundingClientRect());
  const overlap=(a,b)=>a.left<b.right-0.25 && a.right>b.left+0.25 && a.top<b.bottom-0.25 && a.bottom>b.top+0.25;
  const bad=[];
  tris.forEach((t,i)=>boxes.forEach((b,j)=>{ if(overlap(t,b)) bad.push(i+'x'+j); }));
  return { n: tris.length, bad, w: tris.map(t=>+t.width.toFixed(1)), h: tris.map(t=>+t.height.toFixed(1)) };
})()`);
ok(deskTris.n === 4 && deskTris.w.every(w => Math.abs(w - 30) < 1.5) && deskTris.h.every(h => Math.abs(h - 32) < 1.5),
  'desktop: 4 triangles are 30×32, centered on the 16px gap (bounding boxes overlap the banner and body)', JSON.stringify(deskTris));

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await sleep(400);
const phoneFit = await ev(`(()=>{
  const triOf = back => {
    const ban=back.querySelector('.cb-ban').getBoundingClientRect();
    const body=back.querySelector('.cb-body').getBoundingClientRect();
    const info=back.querySelector('.cb-info').getBoundingClientRect();
    return [...back.querySelectorAll('.cb-tri')].map(el=>{
      const r=el.getBoundingClientRect();
      const mid=(r.top+r.bottom)/2;
      const top=Math.abs(mid-(ban.bottom+body.top)/2)<6;
      const bot=Math.abs(mid-(body.bottom+info.top)/2)<6;
      const outerL=Math.abs(r.left-body.left)<=6;
      const outerR=Math.abs(r.right-body.right)<=6;
      return { ok: (top||bot) && (outerL||outerR) && !(top&&bot) && !(outerL&&outerR), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
    });
  };
  const linesOf = bio => {
    const range=document.createRange(), out=[];
    const walker=document.createTreeWalker(bio, NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      if(!node.textContent.trim()) continue;
      range.selectNodeContents(node);
      for(const r of range.getClientRects()){
        if(r.width<0.5 || r.height<0.5) continue;
        out.push({ l:r.left, t:r.top, r:r.right, b:r.bottom, s:node.textContent.slice(0, 20) });
      }
    }
    return out;
  };
  const measure = id => {
    openPick(id); fitCardBanner(); fitCardTable();
    const back=document.getElementById('cardBack');
    let cellN=0, cellBad=[];
    back.querySelectorAll('.cb-grid').forEach(g=>{
      const edge=g.getBoundingClientRect().right;
      g.querySelectorAll('th,td').forEach(td=>{
        const right=td.getBoundingClientRect().right;
        cellN++;
        if(right > edge + 0.5) cellBad.push({ t:td.textContent, over: +(right-edge).toFixed(2) });
      });
    });
    const infoEl=back.querySelector('.cb-info');
    const info=infoEl.getBoundingClientRect();
    const bdgEl=back.querySelector('.cb-info .bdg');
    const bdg=bdgEl.getBoundingClientRect();
    const lines=linesOf(document.getElementById('cbBio'));
    const lineBad=lines.filter(r => r.t < info.top-1 || r.b > info.bottom+1 || r.l < info.left-1 || r.r > info.right+1
      || (r.r > bdg.left+0.5 && r.l < bdg.right-0.5 && r.b > bdg.top+0.5 && r.t < bdg.bottom-0.5));
    const span=bdgEl.querySelector('span');
    const tnode=[...span.childNodes].find(n=>n.nodeType===3);
    const trRange=document.createRange();
    trRange.selectNodeContents(tnode);
    const tr=trRange.getClientRects()[0];
    const text={l:tr.left,t:tr.top,r:tr.right,b:tr.bottom};
    const margin=Math.min(text.l-bdg.left, bdg.right-text.r, text.t-bdg.top, bdg.bottom-text.b);
    const cp=getComputedStyle(bdgEl).clipPath||'';
    let pts=[...cp.matchAll(/(-?[\\d.]+)px\\s+(-?[\\d.]+)px/g)].map(m=>({x:bdg.left+(+m[1]), y:bdg.top+(+m[2])}));
    if(pts.length<3){
      const W=bdg.width, H=bdg.height;
      pts=[
        {x:bdg.left, y:bdg.top+2},
        {x:bdg.left+W-23, y:bdg.top+2},
        {x:bdg.left+W-2.83, y:bdg.top+H/2},
        {x:bdg.left+W-23, y:bdg.top+H-2},
        {x:bdg.left, y:bdg.top+H-2}
      ];
    }
    const pin=(x,y)=>{
      let c=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const xi=pts[i].x, yi=pts[i].y, xj=pts[j].x, yj=pts[j].y;
        if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi)) c=!c;
      }
      return c;
    };
    const cx=(text.l+text.r)/2, cy=(text.t+text.b)/2;
    const inPoly=[[text.l,text.t],[text.r,text.t],[text.r,text.b],[text.l,text.b]].every(([x,y])=>{
      const dx=x<cx?0.4:-0.4, dy=y<cy?0.4:-0.4;
      return pin(x+dx, y+dy);
    });
    const edgeX=(y,side)=>{
      const xs=[];
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const a=pts[j], bp=pts[i];
        if((a.y<=y && bp.y>y) || (bp.y<=y && a.y>y)) xs.push(a.x+(bp.x-a.x)*(y-a.y)/((bp.y-a.y)||1e-9));
      }
      if(!xs.length) return side==='l'?bdg.left:bdg.right;
      return side==='l'?Math.min(...xs):Math.max(...xs);
    };
    const slant=Math.max(edgeX(text.t,'l')-bdg.left, edgeX(text.b,'l')-bdg.left);
    const leftClear=text.l >= bdg.left + slant - 0.5;
    const bioHit=lines.some(r => text.r > r.l+0.5 && text.l < r.r-0.5 && text.b > r.t+0.5 && text.t < r.b-0.5);
    const padR=parseFloat(getComputedStyle(document.getElementById('cbBio')).paddingRight);
    const tris=triOf(back);
    const banR=back.querySelector('.cb-ban').getBoundingClientRect();
    const bodyR=back.querySelector('.cb-body').getBoundingClientRect();
    const overlap=(a,b)=>a.left<b.right-0.25 && a.right>b.left+0.25 && a.top<b.bottom-0.25 && a.bottom>b.top+0.25;
    const triRects=[...back.querySelectorAll('.cb-tri')].map(el=>el.getBoundingClientRect());
    const triClear=triRects.length===4 && triRects.every(t=>![banR,bodyR,info].some(b=>overlap(t,b)));
    return {
      cellN, cellBad: cellBad.slice(0, 4),
      lineN: lines.length, lineBad: lineBad.slice(0, 3),
      triN: tris.length, trisOk: tris.length===4 && tris.every(t=>t.ok),
      triSizeOk: tris.every(t => Math.abs(t.w-30)<1.5 && Math.abs(t.h-32)<1.5),
      triClear,
      infoH: +info.height.toFixed(1), bdgW: +bdg.width.toFixed(1),
      font: parseFloat(getComputedStyle(back.querySelector('.cb-grid table')).fontSize),
      cthl: {
        font: parseFloat(getComputedStyle(span).fontSize),
        margin: +margin.toFixed(2), inPoly, leftClear, slant: +slant.toFixed(2), bioHit, padR,
        text: [+text.l.toFixed(1), +text.t.toFixed(1), +text.r.toFixed(1), +text.b.toFixed(1)],
        bdg: [+bdg.left.toFixed(1), +bdg.top.toFixed(1), +bdg.right.toFixed(1), +bdg.bottom.toFixed(1)]
      }
    };
  };
  const rook=measure('pd3bf6d0'), br=measure('p298cb3a'), jazz=measure('pd39630d');
  openPick('p594ec5d'); fitCardTable();
  const note=document.querySelector('#cardBack .cb-empty');
  const box=note && note.closest('.cb-grid');
  const stats=document.getElementById('cbStats');
  let taira=null;
  if(note && box){
    const nr=note.getBoundingClientRect(), gb=box.getBoundingClientRect();
    const cs=getComputedStyle(note);
    taira={
      text: note.textContent,
      inside: nr.top>=gb.top-1 && nr.bottom<=gb.bottom+1 && nr.left>=gb.left-1 && nr.right<=gb.right+1,
      inGrid: !!box && stats.firstElementChild===box,
      weight: cs.fontWeight, transform: cs.textTransform, family: cs.fontFamily
    };
  }
  return { rook, br, jazz, taira, w: innerWidth };
})()`);
for(const [label, row] of [['Rooker', phoneFit.rook], ['Brown', phoneFit.br], ['Chisholm', phoneFit.jazz]]){
  ok(row && row.cellN > 0 && row.cellBad.length === 0, `390 ${label}: every stat cell is inside the stat box`, JSON.stringify({ cellN: row && row.cellN, bad: row && row.cellBad, font: row && row.font }));
  ok(row.lineN > 0 && row.lineBad.length === 0, `390 ${label}: info-bar lines sit inside the bar and clear the CTHL cap`, JSON.stringify({ lineN: row.lineN, bad: row.lineBad, infoH: row.infoH, bdgW: row.bdgW }));
  ok(row.trisOk && row.triSizeOk, `390 ${label}: 4 triangles are 30×32 and centered in the gaps`, JSON.stringify({ triN: row.triN, trisOk: row.trisOk, triSizeOk: row.triSizeOk }));
  ok(Math.abs(row.bdgW - 84) < 1.5 && row.infoH >= 52, `390 ${label}: info bar is at least 52px and the end cap is 84px`, `h ${row.infoH} bdg ${row.bdgW}`);
  const c=row.cthl;
  ok(!!c && c.font>=16 && c.font<=18 && c.margin>=4 && c.inPoly && c.leftClear && !c.bioHit && c.padR >= row.bdgW+4,
    `390 ${label}: CTHL glyph box is inside the badge polygon, 16–18px, and clear of the bio`, JSON.stringify(c));
}
ok(phoneFit.taira && /No 2025/.test(phoneFit.taira.text) && phoneFit.taira.inside && phoneFit.taira.inGrid
  && phoneFit.taira.weight === '700' && phoneFit.taira.transform === 'uppercase' && /Barlow Condensed/.test(phoneFit.taira.family),
  'Taira: No 2025–26 note is inside the yellow stat box', JSON.stringify(phoneFit.taira));
ok(writes.length === 0, '0 Firebase writes', writes.slice(0, 3).join(' | '));
ok(errs.length === 0, '0 console errors after the cards', errs.slice(0, 4).join(' | '));

ws.close(); chrome.kill(); srv.close();
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
