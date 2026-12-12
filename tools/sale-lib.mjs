// Pure sale matching for tools/sale-entry.mjs. No I/O.
const SUF = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);

export function normName(s){
  let t = String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  t = t.replace(/&/g, ' and ').replace(/\s+n\s+/g, ' and ');
  t = t.replace(/[^\p{L}\p{N}\s]+/gu, '').replace(/\s+/g, ' ').trim();
  const p = t.split(' ').filter(Boolean);
  while(p.length > 1 && SUF.has(p[p.length - 1])) p.pop();
  return p.join(' ');
}

function lev(a, b){
  if(a === b) return 0;
  let prev = Array.from({length: b.length + 1}, (_, i) => i);
  for(let i = 1; i <= a.length; i++){
    const cur = [i];
    for(let j = 1; j <= b.length; j++)
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return b.length ? prev[b.length] : a.length;
}
function ratio(a, b){
  if(a === b) return 1;
  const m = Math.max(a.length, b.length);
  return m ? 1 - lev(a, b) / m : 1;
}

/* Canonical name -> spoken / short forms. Exact alias (after normName) scores 1. */
export const TEAM_ALIASES = {
  'Xpress': ['express', 'xpress', 'x pres'],
  'Fruitdaloom': ['fruit', 'fruit da loom', 'fruitdaloom'],
  'Money Bags': ['money', 'moneybags', 'money bags', 'money bag'],
  'Domers': ['domers', 'dumbers', 'domer'],
  'Sisolak & Son': ['sis', 'sisolak', 'sis n son', 'sis and son', 'sis & son', 'sisolak and son', 'sisolak & son', 'sisolak n son'],
  'Sweathogs': ['hogs', 'sweat hogs', 'sweathogs', 'sweathog', 'sweat hog'],
  'Never Catch Up': ['ncu', 'catch up', 'never catch up', 'nevercatchup'],
  'Birdland': ['bird land', 'birdland', 'birds'],
  'BozOs': ['boz', 'bozo', 'bozos', 'boz os'],
  'Dealers': ['dealers', 'dealer']
};

export function matchTeam(input, teams){
  const q = normName(input);
  const list = teams || [];
  if(!q) return {ok:false, reason:'unmatched', candidates:[]};
  const exact = list.filter(team => [team, ...(TEAM_ALIASES[team] || [])].some(n => normName(n) === q));
  if(exact.length === 1) return {ok:true, team:exact[0], score:1, how: normName(exact[0]) === q ? 'exact' : 'alias'};
  if(exact.length > 1) return {ok:false, reason:'ambiguous', candidates:exact.slice(0, 5).map(team => ({team, score:1}))};
  const scored = list.map(team => {
    let score = 0;
    for(const n of [team, ...(TEAM_ALIASES[team] || [])]) score = Math.max(score, ratio(q, normName(n)));
    return {team, score};
  }).sort((a, b) => b.score - a.score);
  const top = scored[0], second = scored[1];
  const margin = second ? top.score - second.score : 1;
  if(top && top.score >= 0.8 && margin >= 0.1 - 1e-9) return {ok:true, team:top.team, score:top.score, how:'fuzzy'};
  return {ok:false, reason: top && top.score >= 0.8 ? 'ambiguous' : 'unmatched', candidates:scored.slice(0, 5)};
}

function takenSet(takenPids){
  const s = new Set();
  if(takenPids) for(const x of takenPids) s.add(String(x));
  return s;
}
function playerCands(list){
  return list.slice(0, 5).map(p => ({id:String(p.id), name:p.name, team:p.team}));
}
function resolve(list, how, score, taken){
  if(list.length === 1) return {ok:true, player:list[0], score, how};
  const unsold = list.filter(p => !taken.has(String(p.id)));
  if(unsold.length === 1) return {ok:true, player:unsold[0], score, how};
  return {ok:false, reason:'ambiguous', candidates:playerCands(list)};
}

/* Exact norm name, then a single-token last name, then fuzzy ratio >= 0.85.
   A tie with exactly one unsold player picks that one. Otherwise flag. */
export function matchPlayer(input, pool, takenPids){
  const taken = takenSet(takenPids);
  const q = normName(input);
  const players = (pool || []).filter(p => p && p.name);
  if(!q) return {ok:false, reason:'unmatched', candidates:[]};
  const exact = players.filter(p => normName(p.name) === q);
  if(exact.length) return resolve(exact, 'exact', 1, taken);
  const tok = q.split(' ');
  if(tok.length === 1){
    const last = players.filter(p => normName(p.name).split(' ').pop() === tok[0]);
    if(last.length) return resolve(last, 'last', 1, taken);
  }
  const scored = players.map(p => ({p, s:ratio(q, normName(p.name))})).sort((a, b) => b.s - a.s);
  const good = scored.filter(x => x.s >= 0.85);
  if(!good.length) return {ok:false, reason:'unmatched', candidates:playerCands(scored.slice(0, 5).map(x => x.p))};
  const top = good.filter(x => Math.abs(x.s - good[0].s) < 1e-9).map(x => x.p);
  return resolve(top, 'fuzzy', good[0].s, taken);
}

/* "Witt $64 to Sis n Son" / "Bobby Witt Jr 64 Sis & Son" / "Witt for 64 to Money". */
export function parseSay(text){
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if(!raw) return null;
  const re$ = /^(.*?)\s+(?:for\s+)?\$(\d+)\s+(?:to\s+)?(\S(?:.*\S)?)$/i;
  const reN = /^(.*?)\s+(?:for\s+)?(\d+)\s+(?:to\s+)?(\S(?:.*\S)?)$/i;
  const m = (raw.includes('$') ? raw.match(re$) : null) || raw.match(reN);
  if(!m) return null;
  const player = m[1].trim(), price = Number(m[2]), team = m[3].trim();
  if(!player || !team || !Number.isInteger(price) || price < 0) return null;
  return {player, price, team};
}
