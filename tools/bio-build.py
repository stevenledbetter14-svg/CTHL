#!/usr/bin/env python3
"""Build data/bio-2027.js (BIO): the card-back info bar, keyed by pool id. 2026-11-28.

Every value comes from the MLB Stats API (statsapi.mlb.com) and nothing else:
  * /workspace/db2027/notes/player_bio.csv + notes/bio_raw/people_*.json (Eno's pull,
    people?personIds=..&hydrate=currentTeam,draft,transactions,education), primary.
  * Pool players that file does not cover (struck NL/FA rows, the 46 ids that had no
    MLBAM in db2027) use the same API, pulled by MLBAM into
    /workspace/db2027/cards/bio/cache/{people,tx}/<mlbam>.json.
  * pool id -> MLBAM: /workspace/db2027/cards/mlbam-map-2026-11-28.csv (722 + adds, all
    verified by id: 2026 stat line, club and/or transaction; never by name alone).
Text that is not from the API (e.g. the NPB draft/school lines in player_bio.csv) is
ignored. Blank fields are left out (the card hides them). No $ and no ranks.

Fields (strings, already formatted for the bar):
  ht "6'1\"", wt "220", age 23 (on AGE_ASOF), bats/throws RIGHT|LEFT|SWITCH,
  drft "HOU RD 5, 2019" (Rule 4 draft only; RD, never an overall pick),
  acq  per ACQ_FMT below ("Drafted 2019", "Trade from CLE 2021", "Free agent 2026", "Intl FA 2018",
       "Waivers from ATH 2026", "Rule 5 from MIL 2024"; only for an official transaction to the current club),
  born "7-5-03, SANTO DOMINGO, D.R.", home "SAINT CLAIR SHORES, MI" (draft record only; a zip code is never shown as home or birthplace).
ACQ transactions come from /workspace/db2027/cards/bio/cache/tx2 (pulltx2.py; people?hydrate=transactions) and
team_parent.json (minor/winter clubs -> MLB parent, teams?sportIds=...).

Usage: python3 tools/bio-build.py [--check]
Rerun after every pool refresh (after Eno's bio_pull.py/bio_build.py, or after adding the
new MLBAMs to the map and the cache). --check exits 1 if data/bio-2027.js is stale.
"""
import csv, datetime, glob, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'bio-2027.js')
NOTES = '/workspace/db2027/notes'
BIO_CSV = os.path.join(NOTES, 'player_bio.csv')
MAP_CSV = '/workspace/db2027/cards/mlbam-map-2026-11-28.csv'
CACHE = '/workspace/db2027/cards/bio/cache'
AGE_ASOF = datetime.date(2027, 4, 1)   # Opening Day 2027

# ACQ (final rule, Eno 2026-11-28). Only official Stats API transactions to the pool club count:
# typeCode TR, SFA, CLW, R5, and DR on a December Rule 5 draft date (the amateur draft is not a DR
# transaction). SE/RTN/OUT/REL/DES/DFA/SC/ASG/OPT/CU/NUM and the rest are ignored. The latest counted
# transaction must be a move to the pool club (a later move to another club, or a reported-only deal with
# no transaction yet, hides ACQ). No counted transaction: Rule 4 draftee of the pool club -> "Drafted YYYY";
# non-draft-eligible amateur signing (SGN, no from-club, not USA/Puerto Rico) -> "Intl FA YYYY"; else hidden.
# A from-club is shown only when the API has it (minor-league clubs resolve to their MLB parent).
ACQ_FMT = {'TR': 'Trade{frm} {yr}', 'SFA': 'Free agent {yr}', 'CLW': 'Waivers{frm} {yr}',
           'R5': 'Rule 5{frm} {yr}', 'DR': 'Rule 5{frm} {yr}'}
TX2 = os.path.join(CACHE, 'tx2')
PARENT = {int(k): v for k, v in json.load(open(os.path.join(CACHE, 'team_parent.json'))).items()}
AL = {'BAL': 110, 'BOS': 111, 'CHW': 145, 'CLE': 114, 'DET': 116, 'HOU': 117, 'KCR': 118, 'LAA': 108,
      'MIN': 142, 'NYY': 147, 'ATH': 133, 'SEA': 136, 'TBR': 139, 'TEX': 140, 'TOR': 141}
ABBR = {108: 'LAA', 109: 'AZ', 110: 'BAL', 111: 'BOS', 112: 'CHC', 113: 'CIN', 114: 'CLE', 115: 'COL', 116: 'DET',
        117: 'HOU', 118: 'KC', 119: 'LAD', 120: 'WSH', 121: 'NYM', 133: 'ATH', 134: 'PIT', 135: 'SD', 136: 'SEA',
        137: 'SF', 138: 'STL', 139: 'TB', 140: 'TEX', 141: 'TOR', 142: 'MIN', 143: 'PHI', 144: 'ATL', 145: 'CWS',
        146: 'MIA', 147: 'NYY', 158: 'MIL'}
US = {'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR', 'California': 'CA', 'Colorado': 'CO',
      'Connecticut': 'CT', 'Delaware': 'DE', 'District of Columbia': 'DC', 'Florida': 'FL', 'Georgia': 'GA',
      'Hawaii': 'HI', 'Idaho': 'ID', 'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS',
      'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD', 'Massachusetts': 'MA',
      'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS', 'Missouri': 'MO', 'Montana': 'MT',
      'Nebraska': 'NE', 'Nevada': 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM',
      'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK',
      'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
      'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT', 'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA',
      'West Virginia': 'WV', 'Wisconsin': 'WI', 'Wyoming': 'WY', 'Puerto Rico': 'PR'}
COUNTRY = {'Dominican Republic': 'D.R.', 'Republic of Korea': 'KOREA', 'VEN': 'VENEZUELA', 'Puerto Rico': 'P.R.'}
HAND = {'R': 'RIGHT', 'L': 'LEFT', 'S': 'SWITCH'}


def load_seed():
    src = open(os.path.join(ROOT, 'data', 'seed-2027.js'), encoding='utf-8').read()
    m = re.search(r'^const SEED2026 = (\{.*\});$', src, re.M)
    return json.loads(m.group(1))['players']


def team_overrides():
    # 2026-12-18: the app moved from index.html to app.html (index.html is the landing page).
    app_file = os.path.join(ROOT, 'app.html')
    if not os.path.exists(app_file):
        app_file = os.path.join(ROOT, 'index.html')
    html = open(app_file, encoding='utf-8').read()
    block = html[html.index('const POOL_OVERRIDES = {'):html.index('END POOL OVERRIDES')]
    team = block[block.index('"team": {'):block.index('"status": {')]
    status = block[block.index('"status": {'):]
    return (dict(re.findall(r'"(p[0-9a-f]+)":\s*"([A-Z]+)"', team)),
            dict(re.findall(r'"(p[0-9a-f]+)":\s*"([^"]+)"', status)))


def ht(s):
    m = re.match(r"(\d+)' ?(\d+)\"", s or '')
    return f"{m.group(1)}'{m.group(2)}\"" if m else ''


def born(bd, city, state, country):
    if not bd:
        return ''
    d = datetime.date.fromisoformat(bd)
    out = f'{d.month}-{d.day}-{d.year % 100:02d}'
    place = (city or '').strip()
    if re.fullmatch(r'[\d\s-]+', place):   # a zip code, not a place: hide the whole birthplace
        return out.upper()
    if country in ('USA', 'Canada') and state:
        place += ', ' + (US.get(state, state) if len(state) > 2 else state)
    elif country == 'Puerto Rico':
        place += ', P.R.'
    elif country:
        place += ', ' + COUNTRY.get(country, country)
    return (out + (', ' + place.strip(', ') if place.strip(', ') else '')).upper()


def age(bd):
    if not bd:
        return None
    b = datetime.date.fromisoformat(bd)
    return AGE_ASOF.year - b.year - ((AGE_ASOF.month, AGE_ASOF.day) < (b.month, b.day))


def draft_and_home(person):
    dr = [d for d in (person.get('drafts') or []) if (d.get('draftType') or {}).get('code') in (None, 'JR')]
    if not dr:
        return '', '', None, None
    d = sorted(dr, key=lambda x: x.get('year', ''))[-1]   # the draft he signed out of = the latest
    tid = (d.get('team') or {}).get('id')
    drft = f"{ABBR.get(tid, '')} RD {d['pickRound']}, {d['year']}" if tid in ABBR and d.get('pickRound') and d.get('year') else ''
    h = d.get('home') or {}
    home = ''
    if h.get('city') and not re.fullmatch(r'[\d\s-]+', h['city'].strip()) and h.get('country') == 'USA' and h.get('state') in US:
        home = f"{h['city']}, {US[h['state']]}".upper()
    return drft, home, tid, d.get('year')


def parent(team):
    tid = (team or {}).get('id')
    return PARENT.get(tid, tid) if tid else None


def counted(t):
    c = t.get('typeCode')
    return (c in ('TR', 'SFA', 'CLW', 'R5') or (c == 'DR' and (t.get('date') or '')[5:7] == '12')) \
        and parent(t.get('toTeam')) in ABBR   # winter-league and other non-MLB moves never count


def acq_label(txs, org, person, draft_org, draft_year):
    txs = sorted(txs, key=lambda t: t.get('date', ''))   # stable: the API lists same-day moves in order
    cs, last_fa = [], ''
    for t in txs:
        if counted(t):
            cs.append(t)
        elif t.get('typeCode') == 'RTN':       # a returned player voids the moves made by the other clubs
            while cs and parent(cs[-1].get('toTeam')) != parent(t.get('toTeam')):
                cs.pop()
        elif ('free agency' in (t.get('description') or '') or t.get('typeCode') == 'REL') and parent(t.get('toTeam')) in ABBR:
            last_fa = t.get('date', '')        # elected free agency / released: not with the club any more
    last = cs[-1].get('date', '') if cs else ''
    if last_fa and last_fa > last:
        return ''
    if cs:
        t = cs[-1]
        if parent(t.get('toTeam')) != org:
            return ''
        frm = ABBR.get(parent(t.get('fromTeam')), '')
        return ACQ_FMT[t['typeCode']].format(frm=f' from {frm}' if frm else '', yr=t['date'][:4])
    if draft_org is not None:
        return f'Drafted {draft_year}' if draft_org == org else ''
    if (person.get('birthCountry') or '') in ('USA', 'Puerto Rico', ''):
        return ''
    sg = sorted((t for t in txs if t.get('typeCode') == 'SGN' and not t.get('fromTeam') and parent(t.get('toTeam')) == org),
                key=lambda t: t.get('date', ''))
    return f"Intl FA {sg[0]['date'][:4]}" if sg else ''


def main():
    players = load_seed()
    tov, struck = team_overrides()
    mp = {r['pool_id']: r['mlbam'] for r in csv.DictReader(open(MAP_CSV, encoding='utf-8')) if r['mlbam']}
    bio = {r['mlbam']: r for r in csv.DictReader(open(BIO_CSV, encoding='utf-8'))}
    raw = {}
    for f in sorted(glob.glob(os.path.join(NOTES, 'bio_raw', 'people_*.json'))):
        raw.update(json.load(open(f, encoding='utf-8')))
    out, gaps, src_count = {}, [], {'player_bio.csv': 0, 'cache': 0}
    for p in players:
        mid = mp.get(p['id'])
        if not mid:
            gaps.append((p['id'], p['name'], 'no MLBAM'))
            continue
        team = tov.get(p['id'], p['team'])
        org = None if (p['id'] in struck and p['id'] not in tov) else AL.get(team)   # struck NL/FA: no ACQ
        r = bio.get(mid)
        person = raw.get(mid)
        if person is None:
            fp = os.path.join(CACHE, 'people', f'{mid}.json')
            if os.path.exists(fp):
                person = json.load(open(fp, encoding='utf-8'))['people'][0]
        if person is None:
            gaps.append((p['id'], p['name'], f'MLBAM {mid} not pulled'))
            continue
        if str(person.get('id')) != str(mid):
            sys.exit(f'id mismatch {p["name"]} {mid} {person.get("id")}')
        b = {}
        h = ht(person.get('height'))
        if h: b['ht'] = h
        if person.get('weight'): b['wt'] = str(person['weight'])
        a = age(person.get('birthDate'))
        if a is not None: b['age'] = a
        if (person.get('batSide') or {}).get('code') in HAND: b['bats'] = HAND[person['batSide']['code']]
        if (person.get('pitchHand') or {}).get('code') in HAND: b['throws'] = HAND[person['pitchHand']['code']]
        drft, home, d_org, d_year = draft_and_home(person)
        if drft: b['drft'] = drft
        # ACQ: only for an AL pool club, only official API transactions (see ACQ_FMT notes above).
        acq = ''
        if org:
            fp = os.path.join(TX2, f'{mid}.json')
            if not os.path.exists(fp):
                sys.exit(f'no tx cache for {p["name"]} {mid}: run /workspace/db2027/cards/bio/pulltx2.py')
            acq = acq_label(json.load(open(fp, encoding='utf-8'))['transactions'], org, person, d_org, d_year)
        if acq: b['acq'] = acq
        bn = born(person.get('birthDate'), person.get('birthCity'), person.get('birthStateProvince'), person.get('birthCountry'))
        if bn: b['born'] = bn
        if home: b['home'] = home
        out[p['id']] = b
        src_count['player_bio.csv' if r is not None else 'cache'] += 1
    js = ('/* CTHL Auction Manager data file: data/bio-2027.js\n'
          '   BIO: card-back info bar, keyed by pool id. Built by tools/bio-build.py from the MLB Stats API\n'
          '   (statsapi.mlb.com) only. Blank fields are absent and hidden on the card. ACQ per the 2026-11-28 rule (official transactions only).\n'
          f'   Age as of {AGE_ASOF.isoformat()}. Values only: no code. Do not edit by hand. */\n'
          'const BIO = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';\n')
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        print('OK' if cur == js else 'STALE'); sys.exit(0 if cur == js else 1)
    open(OUT, 'w', encoding='utf-8').write(js)
    n = {k: sum(1 for v in out.values() if k in v) for k in ('ht', 'wt', 'age', 'bats', 'throws', 'drft', 'acq', 'born', 'home')}
    print(f'wrote data/bio-2027.js: {len(out)} players ({src_count}); field counts {n}')
    print(f'gaps {len(gaps)}: {gaps}')


if __name__ == '__main__':
    main()
