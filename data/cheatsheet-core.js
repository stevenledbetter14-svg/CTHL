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

  /* 2026-12-24: NFBC 2027 Draft Champions ADP tiebreak for $0 / non-AAV players.
     Tiebreak sort only — never displayed on screen or in PDFs. */
  function adpVal(id, adpMap){
    const map = adpMap || (typeof global.ADP_2027 !== 'undefined' ? global.ADP_2027 : null);
    if(!map) return Infinity;
    const n = Number(map[String(id)]);
    return Number.isFinite(n) && n > 0 ? n : Infinity;
  }

  function comparePlayers(a, b, opts){
    const aavMap = (opts && opts.aav) || (typeof global.AAV_2027 !== 'undefined' ? global.AAV_2027 : {});
    const keeperSet = (opts && opts.keeperSet) || new Set();
    const adpMap = (opts && opts.adp) || (typeof global.ADP_2027 !== 'undefined' ? global.ADP_2027 : {});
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
    const adpMap = (opts && opts.adp) || (typeof global.ADP_2027 !== 'undefined' ? global.ADP_2027 : {});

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
    const aavMap = (opts && opts.aav) || (typeof global.AAV_2027 !== 'undefined' ? global.AAV_2027 : {});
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
    adpVal,
    comparePlayers,
    buildPool,
    pickInfoMap,
    valueStripHTML,
    escHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
