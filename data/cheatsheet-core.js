/* CTHL 2027 shared Cheat Sheet helper (used by cheatsheet.html and app.html) */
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
  const OWNER_ABBR = {'Never Catch Up':'Catch Up','Money Bags':'Money','Fruitdaloom':'Fruit','Sisolak & Son':'Sis & Son'};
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

  function buildPool(opts){
    const players = (opts && opts.players) || [];
    const writeups = (opts && opts.writeups) || {};
    const aavMap = (opts && opts.aav) || {};
    const keeperSet = (opts && opts.keeperSet) || new Set();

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
        lk: lastKey(p.name || ''),
        p
      };
      items.push(item);
      if(groups.has(pos)) groups.get(pos).push(item);
    }

    const cmp = (a, b) => {
      const ha = a.aav > 0 ? 1 : 0;
      const hb = b.aav > 0 ? 1 : 0;
      if(ha !== hb) return hb - ha;
      if(ha && b.aav !== a.aav) return b.aav - a.aav;
      const c = a.lk.localeCompare(b.lk);
      if(c !== 0) return c;
      return a.name.localeCompare(b.name);
    };

    const orderedGroups = POS_GROUPS.map(g => {
      const list = groups.get(g.key) || [];
      list.sort(cmp);
      return { key: g.key, label: g.label, players: list };
    });

    return { items, groups: orderedGroups, total: items.length };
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

  global.CTHL_CS = {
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
    buildPool,
    escHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
