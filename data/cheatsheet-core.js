/* CTHL 2027 shared Cheat Sheet & Draft List helper (used by cheatsheet.html, futures.html, and app.html) */
(function(global){
  'use strict';

  const POS_GROUPS = [
    { key: 'C',  label: 'CATCHERS' },
    { key: '1B', label: 'FIRST BASEMEN' },
    { key: '2B', label: 'SECOND BASEMEN' },
    { key: '3B', label: 'THIRD BASEMEN' },
    { key: 'SS', label: 'SHORTSTOPS' },
    { key: 'OF', label: 'OUTFIELDERS' },
    { key: 'DH', label: 'DESIGNATED HITTERS' },
    { key: 'P',  label: 'PITCHERS' }
  ];

  const AL_CLUBS = ['ATH','BAL','BOS','CHW','CLE','DET','HOU','KCR','LAA','MIN','NYY','SEA','TBR','TEX','TOR'];

  const NAMEPARTICLE = new Set([
    'de','del','de la','della','di','da','das','dos','la','las','los',
    'van','von','der','den','st','st.','mac','mc','le'
  ]);

  function norm(s){
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function lastKey(name){
    const raw = String(name || '').replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
    if(!raw) return '';
    const t = raw.split(' ');
    while(t.length > 1 && /^(jr|sr|ii|iii|iv|v)$/i.test(t[t.length - 1])) t.pop();
    if(t.length === 1) return norm(t[0]);
    let i = t.length - 1;
    for(let j = 1; j < t.length - 1; j++){
      if(NAMEPARTICLE.has(t[j].toLowerCase())){ i = j; break; }
    }
    return norm(t.slice(i).join(' ') + ' ' + t.slice(0, i).join(' '));
  }

  function hitterTokens(p){
    if(!p || p.kind === 'P') return [];
    return String(p.elig || '')
      .split(/[\/,\s]+/)
      .map(s => s.trim())
      .filter(s => s && s !== 'MI' && s !== 'CI' && s !== 'Util');
  }

  function primaryPos(p){
    if(!p) return 'DH';
    if(p.kind === 'P') return 'P';
    const toks = hitterTokens(p);
    // 2026-12-23: UT (utility, no single position) lists under DH, like a hitter with no position.
    if(toks.length === 1 && toks[0] === 'UT') return 'DH';
    return toks[0] || 'DH';
  }

  function otherElig(p){
    if(!p || p.kind === 'P') return '';
    const toks = hitterTokens(p);
    return toks.length > 1 ? toks.slice(1).join('/') : '';
  }

  function displayElig(p){
    if(!p) return '';
    if(p.kind === 'P') return 'P';
    const toks = hitterTokens(p);
    return toks.length ? toks.join('/') : 'DH';
  }

  function keeperIdSet(seed){
    const set = new Set();
    const picks = (seed && seed.picks) || [];
    for(const pk of picks){
      if(pk && pk.keeper && pk.pid) set.add(String(pk.pid));
    }
    return set;
  }

  /* 2026-12-23 (Steven): keeper tags on both cheat sheets read
     lock + keeper salary + abbreviated CTHL owner, e.g. "🔒 $34 Domers".
     Same abbreviations the app uses (OWNER_ABBR in app.html). */
  const OWNER_ABBR = {'Never Catch Up':'CatchUp','Money Bags':'Money','Fruitdaloom':'Fruit','Sisolak & Son':'SisnSon','Sweathogs':'Hogs'};
  function ownerAbbr(t){ return OWNER_ABBR[t] || t || ''; }
  function keeperInfoMap(seed){
    const m = new Map();
    for(const pk of ((seed && seed.picks) || [])){
      if(pk && pk.keeper && pk.pid) m.set(String(pk.pid), { price: pk.price, team: pk.team || '', abbr: ownerAbbr(pk.team || '') });
    }
    return m;
  }
  function keeperTagText(k){
    if(!k) return '';
    return '🔒 $' + (k.price != null ? k.price : 0) + (k.abbr ? ' ' + k.abbr : '');
  }

  function displayAav(id, aavMap, keeperSet){
    const row = aavMap && aavMap[id];
    if(!row) return 0;
    const isK = keeperSet && keeperSet.has(id);
    const val = (isK && row.k != null) ? row.k : row.a;
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  /* 2026-12-24: NFBC 2027 Draft Champions ADP tiebreak for $0 / non-AAV players.
     Tiebreak sort only — never displayed on screen or in PDFs. */
  function adpVal(id, adpMap){
    const map = adpMap || (typeof ADP_2027 !== 'undefined' ? ADP_2027 : null);
    if(!map) return Infinity;
    const n = Number(map[String(id)]);
    return Number.isFinite(n) && n > 0 ? n : Infinity;
  }

  function comparePlayers(a, b, opts){
    const aavMap = (opts && opts.aav) || (typeof AAV_2027 !== 'undefined' ? AAV_2027 : {});
    const keeperSet = (opts && opts.keeperSet) || new Set();
    const adpMap = (opts && opts.adp) || (typeof ADP_2027 !== 'undefined' ? ADP_2027 : {});
    const aavA = (a && typeof a.aav === 'number') ? a.aav : displayAav(String(a && a.id), aavMap, keeperSet);
    const aavB = (b && typeof b.aav === 'number') ? b.aav : displayAav(String(b && b.id), aavMap, keeperSet);
    const ha = aavA > 0 ? 1 : 0;
    const hb = aavB > 0 ? 1 : 0;
    if(ha !== hb) return hb - ha;
    if(ha && aavB !== aavA) return aavB - aavA;
    // Both $0 / non-AAV: NFBC 2027 DC ADP ascending, then alphabetical by last name
    const adpA = (a && typeof a.adp === 'number') ? a.adp : adpVal(a && a.id, adpMap);
    const adpB = (b && typeof b.adp === 'number') ? b.adp : adpVal(b && b.id, adpMap);
    if(adpA !== adpB) return adpA - adpB;
    const lkA = (a && a.lk != null) ? a.lk : lastKey(a && a.name);
    const lkB = (b && b.lk != null) ? b.lk : lastKey(b && b.name);
    const c = lkA.localeCompare(lkB);
    if(c !== 0) return c;
    return String((a && a.name) || '').localeCompare(String((b && b.name) || ''));
  }

  function buildPool(opts){
    const players = (opts && opts.players) || [];
    const writeups = (opts && opts.writeups) || {};
    const aavMap = (opts && opts.aav) || {};
    const keeperSet = (opts && opts.keeperSet) || new Set();
    const adpMap = (opts && opts.adp) || (typeof ADP_2027 !== 'undefined' ? ADP_2027 : {});

    const byId = new Map();
    for(const p of players) byId.set(String(p.id), p);

    const groups = new Map();
    for(const g of POS_GROUPS) groups.set(g.key, []);

    const items = [];
    for(const id of Object.keys(writeups)){
      const p = byId.get(id);
      if(!p) continue;
      const pos = primaryPos(p);
      const aav = displayAav(id, aavMap, keeperSet);
      const item = {
        id,
        name: String(p.name || ''),
        nameNorm: norm(p.name || ''),
        team: String(p.team || ''),
        kind: p.kind === 'P' ? 'P' : 'H',
        pos,
        otherElig: otherElig(p),
        displayElig: displayElig(p),
        aav,
        adp: adpVal(id, adpMap),
        lk: lastKey(p.name || ''),
        p
      };
      items.push(item);
      if(groups.has(pos)) groups.get(pos).push(item);
    }

    const cmp = (a, b) => comparePlayers(a, b, { aav: aavMap, keeperSet, adp: adpMap });

    const orderedGroups = POS_GROUPS.map(g => {
      const list = groups.get(g.key) || [];
      list.sort(cmp);
      list.forEach((item, i) => { item.rank = i + 1; });
      return { key: g.key, label: g.label, players: list };
    });

    return { items, groups: orderedGroups, total: items.length };
  }

  /* 2026-12-24: Dynamic CTHL AAV + keeper / post-draft owner strip for long write-up views.
     Drives from seed/live picks outside prose. */
  function pickInfoMap(picks, taxi){
    const m = new Map();
    for(const pk of (picks || [])){
      if(pk && pk.pid && pk.team){
        m.set(String(pk.pid), {
          pid: String(pk.pid),
          team: String(pk.team),
          abbr: ownerAbbr(String(pk.team)),
          price: pk.price != null ? pk.price : 0,
          keeper: !!pk.keeper,
          taxi: !!pk.taxi
        });
      }
    }
    for(const tx of (taxi || [])){
      if(tx && tx.pid && tx.team && !m.has(String(tx.pid))){
        m.set(String(tx.pid), {
          pid: String(tx.pid),
          team: String(tx.team),
          abbr: ownerAbbr(String(tx.team)),
          price: 0,
          keeper: false,
          taxi: true
        });
      }
    }
    return m;
  }

  function valueStripHTML(id, opts){
    const pid = String(id);
    const aavMap = (opts && opts.aav) || (typeof AAV_2027 !== 'undefined' ? AAV_2027 : {});
    const pickMap = (opts && opts.pickMap) || new Map();
    const pk = pickMap.get(pid) || null;
    const keeperSet = (opts && opts.keeperSet) || (pk && pk.keeper ? new Set([pid]) : new Set());
    const aav = displayAav(pid, aavMap, keeperSet);
    const aavTxt = aav > 0 ? ('$' + aav) : '—';
    let statusHTML = '';
    if(pk){
      if(pk.keeper){
        statusHTML = '<span class="cthl-val-badge cthl-val-keeper" title="Kept by ' + escHtml(pk.team) + ' for $' + escHtml(pk.price) + '">' + escHtml(keeperTagText(pk)) + '</span>';
      } else if(pk.taxi){
        statusHTML = '<span class="cthl-val-badge cthl-val-taxi">🚕 On ' + escHtml(pk.team) + "\'s taxi squad</span>";
      } else {
        statusHTML = '<span class="cthl-val-badge cthl-val-sold">Owned by ' + escHtml(pk.team) + ' — $' + escHtml(pk.price) + '</span>';
      }
    }
    return '<div class="cthl-val-strip" data-pid="' + escHtml(pid) + '">'
      + '<span class="cthl-val-aav"><span class="cthl-val-lbl">CTHL AAV</span> <strong>' + escHtml(aavTxt) + '</strong></span>'
      + statusHTML
      + '</div>';
  }

  function escHtml(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* 2026-12-23: Future Stars marker, shared by both cheat sheets. */
  function futureStarIds(fs){
    const set = new Set();
    const players = fs && fs.players;
    if(players) for(const id of Object.keys(players)) set.add(String(id));
    return set;
  }
  function fsMarkHTML(){
    return '<span class="cs-fsm" title="Future Star" aria-label="Future Star">&#9733;</span>';
  }

  /* Shared ranked Cheat Sheet: stable positional ranks and explicit balanced columns. */
  const sheetStates = new Map();
  const sheetMobile = global.matchMedia ? global.matchMedia('(min-width: 768px)') : null;
  const sheetDesktop = global.matchMedia ? global.matchMedia('(min-width: 1024px)') : null;
  let sheetPrinting = false;

  function sheetTracks(){
    if(sheetPrinting) return 3;
    if(sheetDesktop && sheetDesktop.matches) return 3;
    if(sheetMobile && sheetMobile.matches) return 2;
    return 1;
  }

  function sheetPartition(flat, start, end, k, st){
    const n = end - start;
    if(k <= 1 || n <= 1) return [start, end];
    k = Math.min(k, n);

    const q = new Float64Array(n + 1);
    const begin = new Float64Array(n);
    for(let i = 0; i < n; i++){
      const x = flat[start + i];
      const w = st.weights.get(x.id) || st.defaultRow;
      // q[i+1] accumulates the cost when this player follows another in the same column.
      const followsHeader = (start + i > 0 && flat[start + i - 1].g === x.g) ? 0 : st.midHeader;
      q[i + 1] = q[i] + w + followsHeader;
      begin[i] = st.topHeader + w - q[i + 1];
    }
    const H = (a, b) => begin[a] + q[b];

    let best = null;
    let bestScore = Infinity;
    const consider = cuts => {
      let min = Infinity, max = 0;
      for(let c = 0; c < cuts.length - 1; c++){
        const h = H(cuts[c], cuts[c + 1]);
        if(h < min) min = h;
        if(h > max) max = h;
      }
      const score = max - min;
      if(score < bestScore){
        bestScore = score;
        best = cuts.slice();
      }
    };

    if(k === 2){
      for(let i = 1; i < n; i++) consider([0, i, n]);
    } else {
      // Initialize near proportional boundaries, then explore a bounded window.
      const approx = [];
      for(let i = 0; i < n; i++){
        const x = flat[start + i];
        const w = st.weights.get(x.id) || st.defaultRow;
        approx.push((approx[i - 1] || 0) + w + ((i === 0 || flat[start + i - 1].g !== x.g) ? st.midHeader : 0));
      }
      const total = approx[n - 1];
      const near = fraction => {
        let i = 1;
        while(i < n - 1 && approx[i] < total * fraction) i++;
        return i;
      };
      const c1 = Math.max(1, Math.min(n - 2, near(1 / 3)));
      const c2 = Math.max(c1 + 1, Math.min(n - 1, near(2 / 3)));
      const radius = Math.max(12, Math.ceil(n * .08));
      const lo1 = Math.max(1, c1 - radius), hi1 = Math.min(n - 2, c1 + radius);
      const lo2 = Math.max(2, c2 - radius), hi2 = Math.min(n - 1, c2 + radius);
      for(let i = lo1; i <= hi1; i++){
        for(let j = Math.max(i + 1, lo2); j <= hi2; j++) consider([0, i, j, n]);
      }
      if(!best) consider([0, c1, c2, n]);

      // Expand locally if the optimum lies at the edge of the initial window.
      let improved = true;
      while(improved){
        improved = false;
        const prev = best.slice();
        const prevScore = bestScore;
        for(const d1 of [-1, 0, 1]){
          for(const d2 of [-1, 0, 1]){
            const i = prev[1] + d1, j = prev[2] + d2;
            if(i >= 1 && j > i && j < n) consider([0, i, j, n]);
          }
        }
        if(bestScore < prevScore) improved = true;
      }
    }
    return best.map(i => start + i);
  }

  function sheetColumnsHTML(st, flat, cuts){
    let html = '';
    for(let c = 0; c < cuts.length - 1; c++){
      html += '<div class="cs-ranked-col">';
      let i = cuts[c];
      while(i < cuts[c + 1]){
        const first = flat[i];
        let j = i + 1;
        while(j < cuts[c + 1] && flat[j].g === first.g) j++;
        const last = flat[j - 1];
        const g = st.groups[first.g];
        const range = first.rank === last.rank ? String(first.rank) : (first.rank + '–' + last.rank);
        const continued = i > 0 && flat[i - 1].g === first.g;
        const title = escHtml(g.label) + ' · ' + range + (continued ? ' (cont.)' : '');
        html += '<div class="' + st.opts.header + '" data-group="' + escHtml(g.key) + '"'
          + ' data-start="' + first.rank + '" data-end="' + last.rank + '">'
          + '<span>' + title + '</span><span' + (st.opts.countClass ? ' class="' + st.opts.countClass + '"' : '') + '>'
          + g.rows.length + '</span></div>';
        for(let r = i; r < j; r++) html += flat[r].html;
        i = j;
      }
      html += '</div>';
    }
    return html;
  }

  function sheetLayoutKey(){
    return sheetPrinting ? 'print' : String(sheetTracks());
  }

  function paintSheet(host, st){
    const flat = st.flat;
    const tracks = sheetTracks();
    st.layout = sheetLayoutKey();
    host.classList.add('cs-ranked');
    host.setAttribute('data-cs-tracks', String(tracks));

    if(!flat.length){
      host.innerHTML = '';
      st.cuts = [];
      return;
    }

    let k = tracks;
    if(k > 1){
      if(flat.length <= 12) k = 1;
      else if(flat.length <= 24) k = Math.min(k, 2);
    }

    if(sheetPrinting && st.opts.printPages){
      // Paginate into short three-column blocks so each printed page starts with position headers.
      let html = '';
      let start = 0;
      const capacity = 900;
      while(start < flat.length){
        let end = start;
        let sum = 0;
        const limit = capacity * 3 - st.topHeader * 3 - 60;
        while(end < flat.length){
          const x = flat[end];
          const rowH = 23;
          const add = rowH + ((end === start || flat[end - 1].g !== x.g) ? 32 : 0);
          if(end > start && sum + add > limit) break;
          sum += add;
          end++;
        }
        const remaining = flat.length - end;
        if(remaining > 0 && remaining < 6) end = flat.length;
        const pst = { ...st, weights: new Map(flat.slice(start, end).map(x => [x.id, 23])), defaultRow: 30, topHeader: 27, midHeader: 32 };
        const pk = Math.min(3, end - start <= 12 ? 1 : (end - start <= 24 ? 2 : 3));
        const cuts = sheetPartition(flat, start, end, pk, pst);
        html += '<div class="cs-print-page">' + sheetColumnsHTML(st, flat, cuts) + '</div>';
        start = end;
      }
      host.classList.add('cs-printing');
      host.innerHTML = html;
      st.cuts = [];
      return;
    }

    host.classList.remove('cs-printing');
    const cuts = sheetPartition(flat, 0, flat.length, k, st);
    if(!st.painted || st.dirty || !sameCuts(st.cuts, cuts) || st.paintedLayout !== st.layout){
      host.innerHTML = sheetColumnsHTML(st, flat, cuts);
    }
    st.cuts = cuts;
    st.painted = true;
    st.dirty = false;
    st.paintedLayout = st.layout;

    if(k <= 1 || sheetPrinting || !host.getClientRects().length){
      st.needsMeasure = k > 1 && !sheetPrinting;
      return;
    }

    // Measure rendered rows and headers so wrapped badges and fonts are included in balancing.
    let changed = false;
    for(const row of host.querySelectorAll('.' + st.opts.row)){
      const h = row.getBoundingClientRect().height;
      if(h > 0){
        const id = row.dataset.id;
        if(Math.abs((st.weights.get(id) || 0) - h) > .25){
          if(Math.abs((st.weights.get(id) || st.defaultRow) - h) > .25) changed = true;
          st.weights.set(id, h);
        }
      }
    }
    const top = host.querySelector('.cs-ranked-col > :first-child');
    const mid = [...host.querySelectorAll('.cs-ranked-col > *')].find(e => e.classList.contains(st.opts.header) && e.previousElementSibling);
    const outer = e => {
      const s = getComputedStyle(e);
      return e.getBoundingClientRect().height + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0);
    };
    if(top){
      const h = outer(top);
      if(h > 0 && Math.abs(h - st.topHeader) > .25){ st.topHeader = h; changed = true; }
    }
    if(mid){
      const h = outer(mid);
      if(h > 0 && Math.abs(h - st.midHeader) > .25){ st.midHeader = h; changed = true; }
    }
    st.needsMeasure = false;
    if(changed){
      const next = sheetPartition(flat, 0, flat.length, k, st);
      if(!sameCuts(cuts, next)){
        const active = document.activeElement;
        const focusId = active && host.contains(active) ? active.dataset.id : null;
        host.innerHTML = sheetColumnsHTML(st, flat, next);
        st.cuts = next;
        if(focusId){
          const replacement = [...host.querySelectorAll('[data-id]')].find(e => e.dataset.id === focusId);
          if(replacement) replacement.focus({ preventScroll: true });
        }
      }
    }
  }

  function sameCuts(a, b){
    return !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
  }

  function listenMedia(mq, fn){
    if(!mq) return;
    if(mq.addEventListener) mq.addEventListener('change', fn);
    else if(mq.addListener) mq.addListener(fn);
  }

  function initSheetListeners(){
    if(initSheetListeners.done) return;
    initSheetListeners.done = true;
    const relayout = force => {
      for(const [host, st] of sheetStates){
        if(!force && st.layout === sheetLayoutKey()) continue;
        st.dirty = true;
        st.weights.clear();
        paintSheet(host, st);
      }
    };
    listenMedia(sheetMobile, () => relayout(false));
    listenMedia(sheetDesktop, () => relayout(false));

    let resizeTimer = null;
    global.addEventListener('resize', () => {
      if(sheetPrinting) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        for(const [host, st] of sheetStates){
          if(st.layout !== sheetLayoutKey()){
            st.dirty = true;
            st.weights.clear();
            paintSheet(host, st);
          } else if(host.getClientRects().length && Math.abs(st.width - host.clientWidth) > 1){
            st.width = host.clientWidth;
            paintSheet(host, st);
          }
        }
      }, 120);
    });

    global.addEventListener('beforeprint', () => {
      if(sheetPrinting) return;
      sheetPrinting = true;
      for(const [host, st] of sheetStates){
        st.savedScreen = { weights: new Map(st.weights), topHeader: st.topHeader, midHeader: st.midHeader };
        st.dirty = true;
        paintSheet(host, st);
      }
    });
    global.addEventListener('afterprint', () => {
      if(!sheetPrinting) return;
      sheetPrinting = false;
      for(const [host, st] of sheetStates){
        if(st.savedScreen) Object.assign(st, st.savedScreen);
        st.savedScreen = null;
        st.dirty = true;
        paintSheet(host, st);
      }
    });
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(() => {
        for(const [host, st] of sheetStates) if(!sheetPrinting) paintSheet(host, st);
      });
    }
  }

  function renderSheet(host, groups, opts){
    initSheetListeners();
    let st = sheetStates.get(host);
    if(!st){
      st = {
        opts,
        weights: new Map(),
        defaultRow: 34.19,
        topHeader: opts.topHeader || 38.39,
        midHeader: opts.midHeader || 50.39,
        width: 0
      };
      sheetStates.set(host, st);
      if(typeof ResizeObserver !== 'undefined'){
        const observer = new ResizeObserver(() => {
          if(sheetPrinting || !host.getClientRects().length) return;
          const width = host.clientWidth;
          if(st.needsMeasure || (st.width && Math.abs(st.width - width) > 1)){
            st.width = width;
            paintSheet(host, st);
          } else {
            st.width = width;
          }
        });
        observer.observe(host);
      }
    }
    st.groups = groups.filter(g => g.rows.length);
    st.flat = [];
    st.groups.forEach((g, gi) => {
      for(const row of g.rows){
        st.flat.push({ id: String(row.item.id), rank: row.item.rank, g: gi, html: row.html, tall: !!row.tall });
      }
    });
    st.dirty = true;

    // Keep focus on the same player if a live update replaces the sheet.
    const active = document.activeElement;
    const focusId = active && host.contains(active) && active.dataset ? active.dataset.id : null;
    paintSheet(host, st);
    if(focusId){
      const replacement = [...host.querySelectorAll('[data-id]')].find(e => e.dataset.id === focusId);
      if(replacement && replacement !== document.activeElement) replacement.focus({ preventScroll: true });
    }
    if(host.getClientRects().length) st.width = host.clientWidth;
  }

  function rankHTML(item){
    return '<span class="cs-rank" title="Positional rank" aria-label="Positional rank ' + escHtml(item.rank) + '">' + escHtml(item.rank) + '</span>';
  }

  global.CTHL_CS = {
    renderSheet,
    rankHTML,
    futureStarIds,
    fsMarkHTML,
    POS_GROUPS,
    AL_CLUBS,
    norm,
    lastKey,
    primaryPos,
    otherElig,
    displayElig,
    keeperIdSet,
    keeperInfoMap,
    keeperTagText,
    ownerAbbr,
    displayAav,
    adpVal,
    comparePlayers,
    buildPool,
    pickInfoMap,
    valueStripHTML,
    escHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
