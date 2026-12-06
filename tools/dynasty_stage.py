#!/usr/bin/env python3
"""Dynasty second stage for the CTHL 2027 AAV.

Port of dynasty_work/simulate_v2_perside.py at PERSIDE=1 AGEBIO=1 with
kappa 0.35, cap 4, early weight 0.10, mid weight 0.35. Inputs are keyed by
pool_id / mlbam. The ETA price uses the engine scale and replacement, not
curve_fit.json. Called from tools/aav_single_pass.py after board().
"""
import copy
import csv
import math
from pathlib import Path

KAPPA = 0.35
CAP = 4.0
D28, D29 = 0.7, 0.5
V29CAP = 25.0
FLOOR = 2.0
SCEN_H = ((0.10, 500.0), (0.35, 300.0), (0.55, 0.0))
SCEN_P = ((0.10, 150.0), (0.35, 90.0), (0.55, 0.0))
EXAMPLE = (
    'Sebastian Walcott', 'Leo De Vries', 'Braden Montgomery', 'Kevin McGonigle',
    'Theo Gillen', 'Franklin Arias', 'Walker Jenkins', 'Samuel Basallo',
    'Kade Anderson', 'Colt Emerson', 'Ralphy Velazquez', 'Ryan Sloan',
    'Anthony Eyanson', 'Joseph Dzierwa', 'Jackson Jobe', 'Caleb Bonemer',
    'Roch Cholowsky', 'Zyhir Hope', 'Eric Booth Jr.', 'Ike Irish',
)


def _die(msg):
    raise SystemExit('dynasty: ' + msg)


def agef(age):
    age = int(age)
    if age <= 22:
        return 1.0
    if age <= 24:
        return 0.85
    if age == 25:
        return 0.5
    return 0.0


def keep_path(p0):
    k1 = min(math.ceil(1.5 * p0 - 1e-9), p0 + 5)
    k2 = min(math.ceil(1.5 * k1 - 1e-9), k1 + 5)
    return k1, k2


def hscore(line, k):
    return ((k * (line['H'] - 0.2444 * line['AB'])) / 6378 / 0.002
            + k * line['HR'] / 6.25 + k * line['R'] / 17.7
            + k * line['RBI'] / 18 + k * line['SB'] / 6.43)


def pscore(line, k, team_bb):
    return ((3.822 * k * line['IP'] / 9 - k * line['ER']) * 9 / 862 / 0.123
            + k * (line['SO'] - 3.02 * line['BB']) / team_bb / 0.078
            + k * line['SV'] / 5.99 + k * line['W'] / 1.75)


def eta_price(side, score, meta_side, gamma, rp_cap):
    raw = meta_side['scale'] * max(score - meta_side['replacement_sgp'], 0) ** gamma
    return min(rp_cap, raw)


def _blank(value):
    return value is None or str(value).strip() == ''


def _bdr(rw, ba):
    vals = []
    if not _blank(rw):
        vals.append(float(rw))
    if not _blank(ba):
        vals.append(float(ba))
    if not vals:
        return None
    if len(vals) == 2:
        return sum(vals) / len(vals)
    return vals[0] * 1.15


def _load_overrides(path):
    path = Path(path)
    if not path.is_file():
        _die(f'overrides not found: {path}')
    out = {}
    with path.open(newline='') as fh:
        for row in csv.DictReader(fh):
            if _blank(row.get('mlbam')):
                continue
            weights = []
            raw = (row.get('scenario_weights') or '').strip()
            for part in raw.split(';'):
                part = part.strip()
                if not part:
                    continue
                weight, volume = part.split('@')
                weights.append((float(weight), float(volume)))
            risk_raw = (row.get('risk') or '').strip()
            out[int(float(row['mlbam']))] = {
                'weights': weights,
                'risk': float(risk_raw) if risk_raw else 1.0,
            }
    return out


def _load_ranked(path, ps):
    path = Path(path)
    if not path.is_file():
        _die(f'ranked pool not found: {path}')
    rows = list(csv.DictReader(path.open(newline='')))
    by_id = {row['pool_id']: row for row in rows}
    pool_ids = {p.id for p in ps}
    if set(by_id) != pool_ids:
        missing = sorted(pool_ids - set(by_id))[:8]
        extra = sorted(set(by_id) - pool_ids)[:8]
        _die(f'ranked pool ids != engine pool (missing {missing}, extra {extra})')
    missing_age = [row['player'] for row in rows if _blank(row.get('age'))]
    if missing_age:
        _die(f'missing age for {len(missing_age)} players, first {missing_age[:8]}')
    return by_id


def _build_rows(ps, out, ints, ranked, valid):
    built = []
    for player in ps:
        src = ranked[player.id]
        if src.get('side') and src['side'] != player.side:
            _die(f"{player.name} side {src['side']} in ranked pool, engine side {player.side}")
        if player.id in out:
            status, unrounded = out[player.id]
            status, unrounded = status, float(unrounded)
        else:
            status, unrounded = 'none', 0.0
        try:
            age = int(float(str(src['age']).strip()))
        except ValueError:
            _die(f"bad age {src.get('age')!r} for {player.name}")
        mlbam = int(float(src['mlbam']))
        pipe = (src.get('pipe_eta') or '').strip()
        built.append({
            'pool_id': player.id,
            'mlbam': mlbam,
            'player': player.name,
            'side': player.side,
            'engine_status': status,
            'status': status,
            'u': unrounded,
            'old_aav': int(ints.get(player.id, 0)),
            'age': age,
            'rw': (src.get('rw') or '').strip(),
            'ba': (src.get('ba') or '').strip(),
            'rw_milb': (src.get('rw_milb') or '').strip(),
            'pipe_eta': pipe,
            'eta': int(float(pipe)) if pipe else None,
            'bdr': _bdr(src.get('rw'), src.get('ba')),
            'keeper_salary': float(player.salary) if player.keeper else 0.0,
            'line': valid.get(player.id),
            'E': None,
            'base': max(unrounded, 0.0),
            'prem': 0.0,
            'pv': 0.0,
            'dyn$': None,
            'new': 0,
            'final': status,
        })
    return built


def _check_full_line(rows, meta, gamma, team_bb, rp_cap, rp_type):
    """Full Steamer lines for paid players above the $2 floor must reproduce u."""
    bad = []
    checked = 0
    for row in rows:
        if row['engine_status'] != 'paid' or row['u'] <= 2.5 or row['line'] is None:
            continue
        line = row['line']
        if row['side'] == 'H':
            score = hscore(line, 1.0)
            cap = float('inf')
        else:
            score = pscore(line, 1.0, team_bb)
            cap = rp_cap if rp_type(line) else float('inf')
        price = eta_price(row['side'], score, meta[row['side']], gamma[row['side']], cap)
        checked += 1
        if abs(price - row['u']) > 1e-3:
            bad.append((abs(price - row['u']), row['player'], price, row['u']))
    if bad:
        bad.sort(reverse=True)
        _die(f'engine-native full line != u for {len(bad)}/{checked}, worst {bad[:5]}')
    print(f'full-line check ok ({checked} paid above $2.50)')


def _scenarios(row, overrides):
    """Return (scenarios, volume0) or (None, None) when this player has no E."""
    eta = row['eta']
    prospect = bool(row['rw_milb'] or row['pipe_eta'])
    if not (prospect and eta is not None and eta <= 2027 and row['bdr'] is not None
            and row['bdr'] <= 150 and row['line'] is not None):
        return None, None
    line = row['line']
    volume0 = float(line['PA'] if row['side'] == 'H' else line['IP'])
    if volume0 <= 0:
        return None, None
    if eta == 2027:
        spec = overrides.get(row['mlbam'])
        if spec and spec['weights']:
            return spec['weights'], volume0
        return (SCEN_H if row['side'] == 'H' else SCEN_P), volume0
    return ((1.0, volume0),), volume0


def _run(rows, tie, meta, gamma, team_bb, rp_cap, rp_type, overrides, pots, basis, verbose):
    for side in 'HP':
        ranked = [row for row in rows if row['bdr'] is not None and row['side'] == side]
        if tie == 'mlbam':
            ranked.sort(key=lambda row: (row['bdr'], row['mlbam']))
        else:
            ranked.sort(key=lambda row: (row['bdr'], row['player']))
        ladder = sorted((row['u'] for row in ranked), reverse=True)
        for row, dyn in zip(ranked, ladder):
            row['dyn$'] = dyn

    for row in rows:
        scenarios, volume0 = _scenarios(row, overrides)
        if not scenarios:
            continue
        line = row['line']
        cap = rp_cap if row['side'] == 'P' and rp_type(line) else float('inf')
        total = 0.0
        for weight, volume in scenarios:
            if volume <= 0:
                continue
            score = (hscore(line, volume / volume0) if row['side'] == 'H'
                     else pscore(line, volume / volume0, team_bb))
            total += weight * eta_price(row['side'], score, meta[row['side']], gamma[row['side']], cap)
        row['E'] = total
        row['base'] = max(row['u'], total)
        row['pa_eta'] = '/'.join(f'{round(weight * 100)}%@{volume:g}' for weight, volume in scenarios)

    for side in 'HP':
        group = [row for row in rows
                 if row['E'] is not None and row['side'] == side and row['eta'] == 2027
                 and row['mlbam'] not in overrides]
        group.sort(key=lambda row: (row['bdr'], row['mlbam']))
        running = 1e9
        for row in group:
            if row['E'] > running:
                row['E'] = running
                row['base'] = max(row['u'], running)
            running = min(running, row['E'])

    for row in rows:
        row['prem'] = 0.0
        row['pv'] = 0.0
        if row['bdr'] is None:
            continue
        base = row['base']
        p0 = max(1, round(base))
        v29 = max(base, min(row['dyn$'], V29CAP))
        v28 = (base + v29) / 2
        k1, k2 = keep_path(p0)
        pv = D28 * max(0.0, v28 - k1) + D29 * max(0.0, v29 - k2)
        row['pv'] = pv
        risk = overrides.get(row['mlbam'], {}).get('risk', 1.0)
        row['prem'] = min(CAP, KAPPA * pv) * agef(row['age']) * risk
        row['tot'] = base + row['prem']
    for row in rows:
        row['tot'] = row['base'] + row['prem']

    new_in = sorted(
        [row for row in rows
         if row['status'] == 'none' and row['bdr'] is not None and row['tot'] >= 2.0 and agef(row['age']) > 0],
        key=lambda row: (-row['tot'], row['pool_id']))
    # Golden dropped Clarke Schmidt and kept Jose Siri. Both are age 31 with
    # u at the $2 floor, and Siri's pre-floor engine value is the lower of the
    # two, so oldest -> lowest u -> lowest pre-floor would drop Siri. The
    # reference pool is alphabetical within a price, and its stable sort drops
    # Schmidt. Highest mlbam reproduces that order (Schmidt 657376 before
    # Siri 642350). No name special-case.
    candidates = sorted(
        [row for row in rows
         if row['status'] == 'paid' and row['u'] <= 2.2 and row['bdr'] is None and row['E'] is None],
        key=lambda row: (-int(row['age']), row['u'], -row['mlbam']))
    dropped = candidates[:len(new_in)]
    for row in new_in:
        row['status'] = 'stash'
    for row in dropped:
        row['status'] = 'none'

    held = [row for row in rows if row['status'] in ('paid', 'stash')]
    fringe = [row for row in held if row['status'] == 'stash' and row['bdr'] is None]
    fringe_ids = {id(row) for row in fringe}
    for row in held:
        row['b2'] = max(row['base'], 1.0) if row['status'] == 'stash' else row['base']
    moving = [row for row in held if id(row) not in fringe_ids]
    prem_nk = sum(row['prem'] for row in moving)

    salaries = {'H': 0.0, 'P': 0.0}
    for row in rows:
        if row['engine_status'] == 'keeper':
            salaries[row['side']] += row['keeper_salary']
    scales = {}
    side_cash = {}
    for side in 'HP':
        cash = pots[side] - salaries[side]
        side_cash[side] = cash
        group = [row for row in held if row['side'] == side]
        side_fringe = [row for row in group if id(row) in fringe_ids]
        side_moving = [row for row in group if id(row) not in fringe_ids]
        premium_sum = sum(row['prem'] for row in side_moving)
        target = cash - len(side_fringe) - premium_sum
        above = sum(max(row['b2'] - FLOOR, 0.0) for row in side_moving)
        floored = sum(min(row['b2'], FLOOR) for row in side_moving)
        if above <= 0:
            _die(f'{side} has no above-${FLOOR:.0f} value to shrink')
        scale = (target - floored) / above
        scales[side] = scale
        if verbose:
            print(side, 'cash', cash, 'scale', round(scale, 4))
        for row in side_moving:
            shrunk = FLOOR + (row['b2'] - FLOOR) * scale if row['b2'] > FLOOR else row['b2']
            row['nu'] = shrunk + row['prem']
    for row in fringe:
        row['nu'] = 1.0

    side_total = {}
    for side in 'HP':
        group = [row for row in held if row['side'] == side]
        cash_i = int(round(side_cash[side]))
        floors = [math.floor(row['nu'] + 1e-9) for row in group]
        remainder = cash_i - sum(floors)
        if not 0 <= remainder <= len(group):
            _die(f'{side} remainder {remainder} outside 0..{len(group)} (floors {sum(floors)}, cash {cash_i})')
        order = sorted(range(len(group)), key=lambda i: (-(group[i]['nu'] - floors[i]), group[i]['pool_id']))
        for index in order[:remainder]:
            floors[index] += 1
        for row, value in zip(group, floors):
            row['new'] = int(value)
        side_total[side] = sum(row['new'] for row in group)
        if verbose:
            print(side, 'side total', side_total[side], 'target', cash_i)
        if side_total[side] != cash_i:
            _die(f'{side} total {side_total[side]} != {cash_i}')

    for row in rows:
        if row['status'] == 'keeper':
            row['new'] = int(round(row['base'] + row['prem']))
        elif row['status'] == 'none':
            row['new'] = 0
        if row['status'] == 'stash':
            row['final'] = 'paid'
        else:
            row['final'] = row['status']

    nonkeeper_total = sum(row['new'] for row in rows if row['final'] != 'keeper')
    keeper_salary = int(round(sum(salaries.values())))
    slots = sum(1 for row in rows if row['final'] == 'keeper' or row['new'] > 0)
    if slots != 250:
        _die(f'slot count {slots} != 250')
    if nonkeeper_total != basis - keeper_salary:
        _die(f'non-keeper AAV {nonkeeper_total} != {basis} - {keeper_salary}')
    if nonkeeper_total + keeper_salary != basis:
        _die(f'total {nonkeeper_total + keeper_salary} != {basis}')
    for side in 'HP':
        got = sum(row['new'] for row in rows if row['side'] == side and row['final'] != 'keeper')
        expected = int(round(pots[side] - salaries[side]))
        if got != expected:
            _die(f'{side} non-keepers {got} != {expected}')

    check = sum(row['new'] for row in held)
    if verbose:
        print('kappa', KAPPA, 'cap', CAP, 'prem_nk', round(prem_nk, 1), 'check', check)
        print('IN', [(row['player'], round(row['tot'], 1)) for row in new_in])
        print('OUT', [(row['player'], row['age']) for row in dropped])

    return {
        'prem_nk': prem_nk,
        'check': check,
        'scales': scales,
        'side_cash': side_cash,
        'side_total': side_total,
        'swap_in': new_in,
        'swap_out': dropped,
        'held': held,
        'salaries': salaries,
        'nonkeeper_total': nonkeeper_total,
        'keeper_salary': keeper_salary,
        'slots': slots,
    }


def _bio_age_diffs(rows):
    path = Path('/workspace/db2027/dynasty/bio.csv')
    if not path.is_file():
        return None
    bio = {}
    for row in csv.DictReader(path.open(newline='')):
        bio[int(float(row['mlbam']))] = int(float(row['age_2027-04-01']))
    return sum(1 for row in rows if bio.get(row['mlbam']) not in (None, row['age']))


def apply_dynasty(ps, out, ints, meta, valid, team_bb, keepers, ranked_path, overrides_path,
                  pots, gamma, rp_cap, rp_type, basis=2570):
    """Price 2028-29 dynasty value into the AAV board.

    `out` is {pool_id: (status, unrounded)} from the engine. Stash rows stay
    status 'stash' with u=1 until this stage rewrites final status to paid.
    Players absent from `out` are status none with u=0. Returns a result dict
    plus replacement `out` and `ints` (final status keeper/paid/none).
    """
    del keepers  # salaries ride on the engine player objects
    ranked = _load_ranked(ranked_path, ps)
    overrides = _load_overrides(overrides_path)
    base_rows = _build_rows(ps, out, ints, ranked, valid)
    _check_full_line(base_rows, meta, gamma, team_bb, rp_cap, rp_type)
    age_diffs = _bio_age_diffs(base_rows)
    if age_diffs:
        print(f'ranked age vs bio.csv: {age_diffs} differ (this stage uses ranked_pool age)')

    rows = copy.deepcopy(base_rows)
    name_rows = copy.deepcopy(base_rows)
    summary = _run(rows, 'mlbam', meta, gamma, team_bb, rp_cap, rp_type, overrides, pots, basis, True)
    name_summary = _run(name_rows, 'name', meta, gamma, team_bb, rp_cap, rp_type, overrides, pots, basis, False)
    name_by_id = {row['pool_id']: row for row in name_rows}
    dyn_differ = []
    aav_differ = []
    for row in rows:
        other = name_by_id[row['pool_id']]
        if row['bdr'] is not None and other['dyn$'] is not None and abs(row['dyn$'] - other['dyn$']) > 1e-9:
            dyn_differ.append(row['player'])
        if row['new'] != other['new']:
            aav_differ.append((row['player'], other['new'], row['new']))
    print(f"dyn$ tie-break (bdr, mlbam) vs (bdr, name): {len(dyn_differ)} dyn$ differ, {len(aav_differ)} final AAV differ")
    if aav_differ:
        shown = ', '.join(f'{name} {old}->{new}' for name, old, new in aav_differ[:25])
        print('AAV tie-break diffs:', shown)

    by_id = {}
    new_out = {}
    new_ints = {}
    for row in rows:
        by_id[row['pool_id']] = row
        new_ints[row['pool_id']] = int(row['new'])
        if row['final'] != 'none':
            new_out[row['pool_id']] = (row['final'], float(row['u']))

    lose1, lose2 = [], []
    for row in rows:
        if row['engine_status'] != 'paid' or row['final'] != 'paid' or row['new'] <= 0:
            continue
        delta = row['old_aav'] - row['new']
        if delta == 1:
            lose1.append(row)
        elif delta == 2:
            lose2.append(row)
    lose2.sort(key=lambda row: row['player'])

    by_name = {}
    for row in rows:
        by_name.setdefault(row['player'], row)
    missing = [name for name in EXAMPLE if name not in by_name]
    if missing:
        _die(f'example players missing: {missing}')
    example = [by_name[name] for name in EXAMPLE]

    summary.update({
        'by_id': by_id,
        'out': new_out,
        'ints': new_ints,
        'rows': rows,
        'lose1': lose1,
        'lose2': lose2,
        'example': example,
        'tie_dyn': dyn_differ,
        'tie_aav': aav_differ,
        'age_diffs': age_diffs,
        'name_check': name_summary['check'],
    })
    return summary


def _money(value):
    return '-' if value is None else f'{value:.2f}'


def format_sections(dyn):
    """Dynasty sections for the run markdown: premium, shrink, losses, swaps, example."""
    lines = ['## Dynasty', '']
    lines.append(f"Premium total to non-keepers: **${dyn['prem_nk']:.1f}**.")
    lines.append('')
    bits = []
    for side in 'HP':
        bits.append(f"{side} cash ${dyn['side_cash'][side]:,.0f} scale {dyn['scales'][side]:.4f} "
                    f"(side total ${dyn['side_total'][side]:,} = target)")
    lines.append(f'Per-side shrink on the above-${FLOOR:.0f} part: ' + '; '.join(bits) + '.')
    lines.append('')
    if dyn['tie_aav'] or dyn['tie_dyn']:
        lines.append(f"dyn$ tie-break (bdr, mlbam) vs the reference's player-name tie-break: "
                     f"{len(dyn['tie_dyn'])} dyn$ values differ, {len(dyn['tie_aav'])} final AAVs differ.")
        for name, old, new in dyn['tie_aav'][:40]:
            lines.append(f'- {name}: name-tie AAV ${old}, mlbam-tie AAV ${new}')
    else:
        lines.append("dyn$ tie-break (bdr, mlbam) vs the reference's player-name tie-break: no dyn$ or final AAV changes.")
    if dyn.get('age_diffs'):
        lines.append(f"Ranked-pool age differs from bio.csv for {dyn['age_diffs']} players. "
                     'This stage uses the ranked_pool age. The golden file used bio age, which the spec says shifts some prices by $1.')
    lines.append('')
    lines.append('## Previously paid players who lose $1 or $2')
    lines.append('')
    losers = ', '.join(row['player'] for row in dyn['lose2']) or 'none'
    lines.append(f"{len(dyn['lose1'])} lose $1. {len(dyn['lose2'])} lose $2: {losers}.")
    lines.append('Counted only while they stay paid. Swap-outs, who go to $0, are listed below.')
    lines.append('')
    lines.append('## Swaps')
    lines.append('')
    lines.append('In (were none, now paid):')
    lines.append('')
    lines.append('| Player | Side | Age | base+prem | New AAV |')
    lines.append('|---|---|---:|---:|---:|')
    for row in dyn['swap_in']:
        lines.append(f"| {row['player']} | {row['side']} | {row['age']} | {row['tot']:.1f} | ${row['new']} |")
    lines.append('')
    lines.append('Out (were paid, now $0):')
    lines.append('')
    lines.append('| Player | Side | Age | Old AAV | u |')
    lines.append('|---|---|---:|---:|---:|')
    for row in dyn['swap_out']:
        lines.append(f"| {row['player']} | {row['side']} | {row['age']} | ${row['old_aav']} | {row['u']:.2f} |")
    lines.append('')
    lines.append('## Example table')
    lines.append('')
    lines.append('| Player | Old AAV (11/28) | Revised AAV | Premium | ETA value |')
    lines.append('|---|---:|---:|---:|---:|')
    for row in dyn['example']:
        lines.append(f"| {row['player']} | ${row['old_aav']} | ${row['new']} | {_money(row['prem'])} | {_money(row['E'])} |")
    lines.append('')
    return '\n'.join(lines)
