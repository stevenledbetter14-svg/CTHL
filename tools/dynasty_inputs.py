#!/usr/bin/env python3
"""Stage A dynasty inputs, keyed by MLBAM id. Python 3 stdlib only.

Reads the Rotoworld and Baseball America top-500 lists, the MLB Pipeline
top 100, player bios, and the Steamer pool crosswalk. Writes the dynasty
input files under /workspace/db2027/dynasty/.

The priced pool comes from --pool-src (default steamer/values_2027_steamer.csv),
joined to the seed. Ages missing from notes/player_bio.csv are filled from
data/bio-2027.js or a Stats API birthDate as of 2027-04-01 and written only
to dynasty/bio.csv. notes/player_bio.csv is never written.

Multi-candidate names are never auto-matched. They resolve only through
manual_resolutions.csv, which this script rewrites from the table below
and then reads back. --muncy-as-athletics keeps that file on the Dodgers
id (571970) and applies Athletics 691777 for the comparison run only.
"""

import argparse
import csv
import json
import re
import sys
import unicodedata
import urllib.request
from collections import defaultdict
from datetime import date
from pathlib import Path

csv.field_size_limit(10_000_000)

DYN = Path("/workspace/db2027/dynasty")
RW_SRC = Path("/workspace/db2027/specs/dynasty_work/rotoworld_top500.csv")
BA_SRC = Path("/workspace/db2027/specs/dynasty_work/ba_top500.csv")
PIPE_SRC = Path("/workspace/db2027/prospects/mlb_pipeline_top100_2026-11-11.json")
BIO_SRC = Path("/workspace/db2027/notes/player_bio.csv")
POOL_SRC = Path("/workspace/db2027/steamer/values_2027_steamer.csv")
STEAMER_VALUES = Path("/workspace/db2027/steamer/values_2027_steamer.csv")
SEED_JS = Path("/workspace/CTHL-v2/data/seed-2027.js")
BIO_JS = Path("/workspace/CTHL-v2/data/bio-2027.js")
BUILT_JSON = Path("/workspace/db2027/built.json")
KEEPERS_CSV = Path("/workspace/db2027/keepers/keeper_split_2026-11-20_room.csv")
PEOPLE_CACHE = Path("/workspace/db2027/cards/bio/cache/people")
AGE_ASOF = date(2027, 4, 1)
PITCH_POS = ('LHP', 'RHP', 'P', 'SP', 'RP')
BAT_SRC = Path("/workspace/db2027/steamer/2027_bat.json")
PIT_SRC = Path("/workspace/db2027/steamer/2027_pit.json")
JOIN_SRC = Path("/workspace/db2027/specs/dynasty_work/pool_dynasty_join.csv")

# List nicknames -> the abbreviations used by Steamer and player_bio.
NICK_TO_ABBR = {
    "Angels": "LAA",
    "Astros": "HOU",
    "Athletics": "ATH",
    "Blue Jays": "TOR",
    "Braves": "ATL",
    "Brewers": "MIL",
    "Cardinals": "STL",
    "Cubs": "CHC",
    "Diamondbacks": "ARI",
    "Dodgers": "LAD",
    "Free Agent": "FA",
    "Giants": "SFG",
    "Guardians": "CLE",
    "Mariners": "SEA",
    "Marlins": "MIA",
    "Mets": "NYM",
    "Nationals": "WSN",
    "Orioles": "BAL",
    "Padres": "SDP",
    "Phillies": "PHI",
    "Pirates": "PIT",
    "Rangers": "TEX",
    "Rays": "TBR",
    "Red Sox": "BOS",
    "Reds": "CIN",
    "Rockies": "COL",
    "Royals": "KCR",
    "Tigers": "DET",
    "Twins": "MIN",
    "White Sox": "CHW",
    "Yankees": "NYY",
}

MUNCY_LAD = "571970"
MUNCY_ATH = "691777"
MUNCY_NOTE = (
    "list row reads Dodgers, age 36 = LAD Muncy 571970 (Steamer LAD); "
    "A's Muncy 691777 is 24. Flip to 691777 only if Eno overrides."
)

# list, rank, mlbam, note. Names are copied from the list row at write time.
# Every one of these had more than one mlbam for the normalized name.
MANUAL = [
    ("rw", 18, "677594",
     "Mariners OF age 26 matches bio/Steamer SEA 677594 (age 26). "
     "Other Julio Rodriguez 680588 has no team."),
    ("rw", 25, "608070",
     "Guardians 3B age 34 matches bio/Steamer CLE 608070 (age 34). "
     "Other Jose Ramirez ids are DET 829759 or teamless."),
    ("rw", 36, "695243",
     "Padres RP age 28 matches Steamer SDP pitcher 695243. "
     "KCR Mason Miller 692223 is a different club."),
    ("rw", 67, "671922",
     "Guardians RP age 28 matches bio/Steamer CLE 671922 (age 27). "
     "NYY Cade Smith 694696 is a different club."),
    ("rw", 128, "683003",
     "Pirates SP age 28. Both ids are PIT; 683003 is the pitcher "
     "(Steamer IP 140) and 702262 is a batter stub (PA 1.0)."),
    ("rw", 184, "671277",
     "Yankees 1B age 27, name includes Jr. Matches bio/Steamer NYY batter "
     "671277 (Luis Garcia Jr., age 26). Other NYY Luis Garcia 677651 is a "
     "pitcher stub (IP 1.0); remaining ids are CLE or teamless."),
    ("rw", 247, "836582",
     "Giants SS/3B age 18. 836582 is the SFG batter. The other Giants id "
     "815211 is a pitcher stub; MIN 801346 and teamless 703461 are not this row."),
    ("rw", 251, "669257",
     "Dodgers C age 32 matches Steamer LAD batter 669257. "
     "Other Will Smith 519293 has no team."),
    ("rw", 260, "621242",
     "Dodgers RP age 33 matches Steamer LAD pitcher 621242. "
     "Other Edwin Diaz 641521 has no team."),
    ("rw", 314, MUNCY_LAD, MUNCY_NOTE),
    ("ba", 20, "677594",
     "Mariners OF age 26 matches bio/Steamer SEA 677594 (age 26). "
     "Other Julio Rodriguez 680588 has no team."),
    ("ba", 50, "608070",
     "Guardians 3B age 34 matches bio/Steamer CLE 608070 (age 34). "
     "Other Jose Ramirez ids are DET 829759 or teamless."),
    ("ba", 59, "683003",
     "Pirates RHP age 28. Both ids are PIT; 683003 is the pitcher "
     "(Steamer IP 140) and 702262 is a batter stub (PA 1.0)."),
    ("ba", 63, "695243",
     "Padres RHP age 28 matches Steamer SDP pitcher 695243. "
     "KCR Mason Miller 692223 is a different club."),
    ("ba", 79, "671922",
     "Guardians RHP age 28 matches bio/Steamer CLE 671922 (age 27). "
     "NYY Cade Smith 694696 is a different club."),
    ("ba", 146, "671277",
     "Yankees 1B age 27 matches bio/Steamer NYY batter 671277 "
     "(Luis Garcia Jr., age 26). Other NYY Luis Garcia 677651 is a pitcher stub."),
    ("ba", 154, "669257",
     "Dodgers C age 32 matches Steamer LAD batter 669257. "
     "Other Will Smith 519293 has no team."),
    ("ba", 276, MUNCY_LAD, MUNCY_NOTE),
    ("ba", 309, "621242",
     "Dodgers RHP age 33 matches Steamer LAD pitcher 621242. "
     "Other Edwin Diaz 641521 has no team."),
    ("ba", 375, "836582",
     "Giants SS/3B age 18. 836582 is the SFG batter. The other Giants id "
     "815211 is a pitcher stub; MIN 801346 and teamless 703461 are not this row."),
    ("ba", 450, "801725",
     "Orioles LHP age 24 matches bio/Steamer BAL 801725 (age 23, pitcher). "
     "HOU 825479 and SDP 808029 are batters on other clubs."),
    ("ba", 462, "804668",
     "Pirates C age 26 matches Steamer PIT batter 804668 (Rafael Flores Jr.). "
     "TOR 821012 is a different club."),
]

NAME_KEYS = {"name", "fullname", "playername", "usename", "boxscorename"}


def n(s):
    """Same normalizer as dynasty_work/build_dataset.py n()."""
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[.'’]", "", s)
    s = re.sub(r"\b(jr|iii|ii)\b", "", s)
    return re.sub(r"\s+", " ", s).strip()


def norm_id(value):
    if value is None or value == "":
        return ""
    if isinstance(value, float):
        if value != int(value):
            return ""
        return str(int(value))
    text = str(value).strip()
    if text.endswith(".0"):
        text = text[:-2]
    return text if text.isdigit() else ""


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def write_csv(path, fieldnames, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, lineterminator="\n", extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({key: row.get(key, "") for key in fieldnames})


def harvest_names(obj, found):
    if isinstance(obj, dict):
        for key, value in obj.items():
            if key.lower() in NAME_KEYS and isinstance(value, str):
                found.append(value)
            else:
                harvest_names(value, found)
    elif isinstance(obj, list):
        for value in obj:
            harvest_names(value, found)


def add_candidate(index, name, mlbam, team, age, source):
    mlbam = norm_id(mlbam)
    if not name or not mlbam:
        return
    slot = index[n(name)].setdefault(mlbam, {"teams": set(), "ages": set(), "sources": set()})
    if team and str(team) not in ("None", "null"):
        slot["teams"].add(str(team))
    if age not in (None, ""):
        slot["ages"].add(str(age))
    slot["sources"].add(source)


def load_pipeline():
    payload = json.loads(PIPE_SRC.read_text(encoding="utf-8"))
    rows = []
    for entry in payload:
        mlbam = norm_id(entry["playerEntity"]["player"]["__ref"].split(":")[1])
        eta = entry["playerEntity"].get("eta")
        eta_text = "" if eta is None else str(eta)
        rank = entry.get("rank")
        rows.append({"mlbam": mlbam, "pipe_rank": "" if rank is None else str(rank), "pipe_eta": eta_text, "entry": entry})
    return rows


def load_candidates(bio_rows, pipeline_rows):
    index = defaultdict(dict)
    for row in bio_rows:
        add_candidate(index, row.get("name"), row.get("mlbam"), row.get("team"), row.get("age_2027-04-01"), "bio")
    for label, path in (("bat", BAT_SRC), ("pit", PIT_SRC)):
        for row in json.loads(path.read_text(encoding="utf-8")):
            league = row.get("League")
            add_candidate(
                index,
                row.get("PlayerName"),
                row.get("xMLBAMID"),
                row.get("Team"),
                None,
                f"{label}:{league}",
            )
    for row in pipeline_rows:
        names = []
        harvest_names(row["entry"], names)
        for name in names:
            add_candidate(index, name, row["mlbam"], None, None, "pipeline")
    return index


def candidate_text(slot):
    parts = []
    for mlbam, info in sorted(slot.items(), key=lambda item: int(item[0])):
        teams = "/".join(sorted(info["teams"])) or "-"
        ages = "/".join(sorted(info["ages"])) or "-"
        parts.append(f"{mlbam}:{teams}:age{ages}")
    return ";".join(parts)


def write_manual(list_rows):
    """Write the canonical resolutions, then the caller reads that file."""
    by_key = {}
    for code, rows in list_rows.items():
        for row in rows:
            by_key[(code, int(row["rank"]))] = row
    out = []
    seen = set()
    for code, rank, mlbam, note in MANUAL:
        key = (code, int(rank))
        if key in seen:
            raise SystemExit(f"duplicate manual key {key}")
        seen.add(key)
        source = by_key.get(key)
        if source is None:
            raise SystemExit(f"manual row {code} rank {rank} is not on the list")
        out.append({
            "list": code,
            "rank": str(rank),
            "name": source["player"],
            "mlbam": norm_id(mlbam),
            "note": note,
        })
    write_csv(DYN / "manual_resolutions.csv", ["list", "rank", "name", "mlbam", "note"], out)


def read_manual():
    rows = read_csv(DYN / "manual_resolutions.csv")
    manual = {}
    for row in rows:
        key = (row["list"].strip(), int(row["rank"]))
        if key in manual:
            raise SystemExit(f"manual_resolutions.csv has duplicate {key}")
        manual[key] = row
    return manual


def resolve_row(code, row, index, manual, pool_names, muncy_as_athletics):
    key_name = n(row["player"])
    slot = index.get(key_name, {})
    rank = int(row["rank"])
    team = row.get("team", "")
    if team not in NICK_TO_ABBR:
        raise SystemExit(f"{code} rank {rank} team {team!r} has no abbreviation")
    base = {
        "list": code,
        "rank": str(rank),
        "name": row["player"],
        "team": team,
        "team_abbr": NICK_TO_ABBR[team],
        "age": row.get("age", ""),
        "pos": row.get("pos", ""),
        "milb_flag": (row.get("milb_rank") or "").strip() if code == "rw" else "",
    }
    if len(slot) == 1:
        mlbam = next(iter(slot))
        return {**base, "mlbam": mlbam, "match_method": "auto", "status": "matched"}
    if len(slot) > 1:
        chosen = manual.get((code, rank))
        if chosen is None or n(chosen.get("name", "")) != key_name:
            return {
                **base,
                "mlbam": "",
                "match_method": "",
                "status": "unresolved",
                "reason": "multiple mlbam candidates and no manual resolution",
                "candidate_mlbams": candidate_text(slot),
            }
        mlbam = norm_id(chosen.get("mlbam"))
        if muncy_as_athletics and key_name == "max muncy":
            mlbam = MUNCY_ATH
        if mlbam not in slot:
            return {
                **base,
                "mlbam": "",
                "match_method": "",
                "status": "unresolved",
                "reason": f"manual mlbam {mlbam or '(blank)'} is not a candidate",
                "candidate_mlbams": candidate_text(slot),
            }
        return {**base, "mlbam": mlbam, "match_method": "manual", "status": "matched"}
    if key_name in pool_names:
        return {
            **base,
            "mlbam": "",
            "match_method": "",
            "status": "unresolved",
            "reason": "no mlbam candidate but normalized name matches a pool player",
            "candidate_mlbams": "",
        }
    return {
        **base,
        "mlbam": "",
        "match_method": "",
        "status": "no_candidate",
        "reason": "no mlbam candidate; normalized name is not a pool player",
    }


def age_on(birth, asof=AGE_ASOF):
    year, month, day = (int(part) for part in str(birth)[:10].split("-"))
    return asof.year - year - ((asof.month, asof.day) < (month, day))


def load_seed_ids():
    text = SEED_JS.read_text(encoding="utf-8")
    blob = text[text.index("const SEED2026 = ") + len("const SEED2026 = "):]
    blob = blob[:blob.index(";\n")]
    return {player["id"] for player in json.loads(blob)["players"]}


def load_bio_ages():
    """pool id -> age from data/bio-2027.js. Empty when the file is absent."""
    if not BIO_JS.is_file():
        return {}
    text = BIO_JS.read_text(encoding="utf-8")
    marker = "const BIO = "
    blob = text[text.index(marker) + len(marker):]
    blob = blob[:blob.index(";\n")]
    data = json.loads(blob)
    return {pid: rec.get("age") for pid, rec in data.items() if isinstance(rec, dict)}


def birth_from_people(mlbam):
    """Birth date from the people cache, or one Stats API GET if the file is absent."""
    path = PEOPLE_CACHE / f"{mlbam}.json"
    if path.is_file():
        person = json.loads(path.read_text(encoding="utf-8"))["people"][0]
    else:
        url = f"https://statsapi.mlb.com/api/v1/people/{mlbam}?hydrate=currentTeam,draft,education"
        with urllib.request.urlopen(url, timeout=30) as handle:
            payload = json.load(handle)
        person = payload["people"][0]
        if str(person.get("id")) != str(mlbam):
            raise SystemExit(f"statsapi id mismatch for {mlbam}: {person.get('id')}")
        PEOPLE_CACHE.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    if str(person.get("id")) != str(mlbam):
        raise SystemExit(f"people cache id mismatch for {mlbam}: {person.get('id')}")
    return person.get("birthDate") or ""


def engine_side(group, mlbam, positions):
    """Same side rule as excel_method/aav_model.current()."""
    if group:
        return "H" if group == "hitter" else "P"
    pos = positions.get(str(mlbam), "")
    if not pos:
        raise SystemExit(f"missing side for mlbam {mlbam}")
    return "P" if pos in PITCH_POS else "H"


def extend_bio(bio_by_id, pool_rows):
    """Ages for priced-pool mlbams that notes/player_bio.csv does not have.

    Writes nothing. The caller appends the returned rows to dynasty/bio.csv only.
    """
    bio_ages = None
    added = []
    for row in pool_rows:
        mlbam = norm_id(row.get("mlbam"))
        name = row.get("player") or row.get("name") or row.get("pool_id")
        if not mlbam:
            raise SystemExit(f"{row.get('pool_id')} {name} has blank mlbam")
        bio = bio_by_id.get(mlbam)
        age = (bio or {}).get("age_2027-04-01", "")
        if bio and str(age).strip() != "":
            continue
        if bio_ages is None:
            bio_ages = load_bio_ages()
        js_age = bio_ages.get(row["pool_id"])
        if js_age is not None and str(js_age).strip() != "":
            age = str(int(js_age))
            source = "bio-2027.js"
        else:
            birth = birth_from_people(mlbam)
            if not birth:
                raise SystemExit(f"{row['pool_id']} {name} mlbam {mlbam} has no bio age")
            age = str(age_on(birth))
            source = "statsapi birthDate"
        bio_by_id[mlbam] = {"mlbam": mlbam, "name": name, "age_2027-04-01": age}
        added.append({"mlbam": mlbam, "age_2027-04-01": age, "pool_id": row["pool_id"], "name": name, "source": source})
    return added


def load_pool_crosswalk(bio_by_id, pool_rows):
    """Priced pool from --pool-src, mlbam filled from the values file, side from the engine rule."""
    if not pool_rows:
        raise SystemExit("pool source is empty")
    values = {row["pool_id"]: row for row in read_csv(STEAMER_VALUES)}
    positions = {str(row["id"]): row["pos"] for row in json.loads(BUILT_JSON.read_text(encoding="utf-8"))["T"]}
    keepers = {row["pid"]: row for row in read_csv(KEEPERS_CSV)}
    seed_ids = load_seed_ids()
    missing_seed = [row["pool_id"] for row in pool_rows if row["pool_id"] not in seed_ids]
    if missing_seed:
        raise SystemExit(f"pool ids not in the seed: {missing_seed[:8]}")
    used = defaultdict(list)
    crosswalk = []
    seen = set()
    for row in pool_rows:
        pid = row["pool_id"]
        if pid in seen:
            raise SystemExit(f"duplicate pool id {pid}")
        seen.add(pid)
        values_row = values.get(pid, {})
        mlbam = norm_id(row.get("mlbam")) or norm_id(values_row.get("mlbam"))
        name = row.get("player") or row.get("name") or values_row.get("name") or ""
        if not mlbam:
            raise SystemExit(f"{pid} {name} has blank mlbam")
        if "group" in row:
            group = (row.get("group") or "").strip()
        else:
            group = (values_row.get("group") or "").strip()
        if "group" not in row and row.get("side") in ("H", "P"):
            side = row["side"]
        else:
            side = engine_side(group, mlbam, positions)
        if pid in keepers and keepers[pid]["kind"] != side:
            raise SystemExit(f"keeper side mismatch {name}: pool {side}, keeper list {keepers[pid]['kind']}")
        status = "keeper" if pid in keepers else "none"
        used[mlbam].append(pid)
        bio = bio_by_id.get(mlbam)
        age = (bio or {}).get("age_2027-04-01", "")
        if not bio or str(age).strip() == "":
            raise SystemExit(f"{pid} {name} mlbam {mlbam} has no bio age")
        audit = name
        if n(name) != n(bio.get("name", "")):
            audit = f"{name} | bio:{bio.get('name', '')}"
        crosswalk.append({
            "mlbam": mlbam,
            "pool_id": pid,
            "name_audit": audit,
            "match_method": "steamer",
            "player": name,
            "side": side,
            "status": status,
            "age_bio": str(age).strip(),
        })
    dupes = {mlbam: ids for mlbam, ids in used.items() if len(ids) > 1}
    if dupes:
        raise SystemExit(f"mlbam maps to more than one pool id: {dupes}")
    return pool_rows, crosswalk


def lookup_leo(bio_rows):
    hits = sorted({
        norm_id(row.get("mlbam"))
        for row in bio_rows
        if n(row.get("name")) == "leo de vries" and norm_id(row.get("mlbam"))
    })
    if len(hits) != 1:
        raise SystemExit(f"Leo De Vries mlbam lookup failed: {hits}")
    return hits[0]


def pick_list_row(rows):
    """One list contribution per mlbam. Names are unique per list, so this is a guard."""
    if not rows:
        return None
    return min(rows, key=lambda row: int(row["rank"]))


def build(muncy_as_athletics, pool_src):
    DYN.mkdir(parents=True, exist_ok=True)
    rw_rows = read_csv(RW_SRC)
    ba_rows = read_csv(BA_SRC)
    bio_rows = read_csv(BIO_SRC)
    pipeline_rows = load_pipeline()
    write_manual({"rw": rw_rows, "ba": ba_rows})
    manual = read_manual()
    index = load_candidates(bio_rows, pipeline_rows)
    bio_by_id = {}
    for row in bio_rows:
        mlbam = norm_id(row.get("mlbam"))
        if mlbam in bio_by_id:
            raise SystemExit(f"duplicate bio mlbam {mlbam}")
        bio_by_id[mlbam] = row
    pool_rows = read_csv(pool_src)
    added_ages = extend_bio(bio_by_id, pool_rows)
    pool, crosswalk = load_pool_crosswalk(bio_by_id, pool_rows)
    pool_names = {n(row["player"]) for row in crosswalk}
    pool_mlbams = {row["mlbam"] for row in crosswalk}
    pipe_by_id = {}
    for row in pipeline_rows:
        pipe_by_id[row["mlbam"]] = row

    resolved = {"rw": [], "ba": []}
    not_in_pool = []
    unresolved = []
    for code, rows in (("rw", rw_rows), ("ba", ba_rows)):
        for row in rows:
            item = resolve_row(code, row, index, manual, pool_names, muncy_as_athletics)
            if item["status"] == "matched":
                resolved[code].append(item)
                if item["mlbam"] not in pool_mlbams:
                    not_in_pool.append({
                        **item,
                        "reason": "matched mlbam is not a pool player",
                    })
            elif item["status"] == "no_candidate":
                not_in_pool.append(item)
            else:
                unresolved.append(item)

    leo = lookup_leo(bio_rows)
    write_csv(
        DYN / "overrides.csv",
        ["mlbam", "scenario_weights", "risk"],
        [{"mlbam": leo, "scenario_weights": "0.06@400;0.30@250;0.64@0", "risk": "0.75"}],
    )
    bio_out = [{"mlbam": norm_id(row["mlbam"]), "age_2027-04-01": row.get("age_2027-04-01", "")} for row in bio_rows]
    have_age = {row["mlbam"] for row in bio_out}
    for row in added_ages:
        if row["mlbam"] not in have_age:
            bio_out.append({"mlbam": row["mlbam"], "age_2027-04-01": row["age_2027-04-01"]})
            have_age.add(row["mlbam"])
    write_csv(DYN / "bio.csv", ["mlbam", "age_2027-04-01"], bio_out)
    write_csv(
        DYN / "crosswalk.csv",
        ["mlbam", "pool_id", "name_audit", "match_method"],
        crosswalk,
    )
    write_csv(
        DYN / "pipeline_eta_2026-11-11.csv",
        ["mlbam", "pipe_rank", "pipe_eta"],
        [{"mlbam": row["mlbam"], "pipe_rank": row["pipe_rank"], "pipe_eta": row["pipe_eta"]} for row in pipeline_rows],
    )

    rw_matched = sorted(resolved["rw"], key=lambda row: int(row["rank"]))
    ba_matched = sorted(resolved["ba"], key=lambda row: int(row["rank"]))
    write_csv(
        DYN / "dynasty_rw_2026-12-02.csv",
        ["mlbam", "rank", "name", "team", "age", "milb_flag"],
        [{
            "mlbam": row["mlbam"],
            "rank": row["rank"],
            "name": row["name"],
            "team": row["team_abbr"],
            "age": row["age"],
            "milb_flag": row["milb_flag"],
        } for row in rw_matched],
    )
    write_csv(
        DYN / "dynasty_ba_2026-10-14.csv",
        ["mlbam", "rank", "name", "team", "age"],
        [{
            "mlbam": row["mlbam"],
            "rank": row["rank"],
            "name": row["name"],
            "team": row["team_abbr"],
            "age": row["age"],
        } for row in ba_matched],
    )

    rw_by_id = defaultdict(list)
    ba_by_id = defaultdict(list)
    for row in rw_matched:
        rw_by_id[row["mlbam"]].append(row)
    for row in ba_matched:
        ba_by_id[row["mlbam"]].append(row)
    for label, grouped in (("rw", rw_by_id), ("ba", ba_by_id)):
        for mlbam, group in grouped.items():
            if len(group) > 1:
                ranks = [row["rank"] for row in group]
                print(f"collision {label} mlbam {mlbam} ranks {ranks}; keeping the best rank", file=sys.stderr)

    milb_ids = {row["mlbam"] for row in rw_matched if row["milb_flag"]}
    pipe_ids = set(pipe_by_id)
    eligibility = []
    for row in crosswalk:
        flag = "1" if row["mlbam"] in milb_ids or row["mlbam"] in pipe_ids else "0"
        eligibility.append({"mlbam": row["mlbam"], "prospect_eligible": flag})
    eligibility.sort(key=lambda row: int(row["mlbam"]))
    write_csv(DYN / "prospect_eligibility.csv", ["mlbam", "prospect_eligible"], eligibility)

    ranked = []
    for row in crosswalk:
        mlbam = row["mlbam"]
        rw = pick_list_row(rw_by_id.get(mlbam, []))
        ba = pick_list_row(ba_by_id.get(mlbam, []))
        pipe = pipe_by_id.get(mlbam)
        age = ""
        if rw and rw["age"] != "":
            age = rw["age"]
        elif ba and ba["age"] != "":
            age = ba["age"]
        else:
            age = row["age_bio"]
        ranked.append({
            "pool_id": row["pool_id"],
            "mlbam": mlbam,
            "player": row["player"],
            "side": row["side"],
            "status": row["status"],
            "rw": rw["rank"] if rw else "",
            "rw_milb": rw["milb_flag"] if rw else "",
            "ba": ba["rank"] if ba else "",
            "pipe_rank": pipe["pipe_rank"] if pipe else "",
            "pipe_eta": pipe["pipe_eta"] if pipe else "",
            "age": age,
        })
    ranked_path = DYN / "ranked_pool.csv"
    ranked_fields = ["pool_id", "mlbam", "player", "side", "status", "rw", "rw_milb", "ba", "pipe_rank", "pipe_eta", "age"]
    write_csv(ranked_path, ranked_fields, ranked)
    if muncy_as_athletics:
        write_csv(DYN / "ranked_pool_muncy_ath.csv", ranked_fields, ranked)

    not_in_pool.sort(key=lambda row: (row["list"], int(row["rank"])))
    write_csv(
        DYN / "not_in_pool.csv",
        ["list", "rank", "name", "team", "age", "mlbam", "match_method", "reason"],
        not_in_pool,
    )
    unresolved.sort(key=lambda row: (row["list"], int(row["rank"])))
    write_csv(
        DYN / "unmatched_review.csv",
        ["list", "rank", "name", "team", "age", "candidate_mlbams", "reason"],
        unresolved,
    )

    join_rows = {row["pool_id"]: row for row in read_csv(JOIN_SRC)}
    ranked_ids = {row["pool_id"] for row in ranked}
    new_ids = sorted(ranked_ids - set(join_rows))
    left_ids = sorted(set(join_rows) - ranked_ids)
    print(f"name-join intersection {len(ranked_ids & set(join_rows))}; new pool ids {len(new_ids)}; left the priced pool {len(left_ids)}")
    if new_ids:
        print("not in pool_dynasty_join.csv: " + ", ".join(new_ids))
    if left_ids:
        print("in pool_dynasty_join.csv but not in the priced pool: " + ", ".join(left_ids))
    diffs = []
    for row in ranked:
        old = join_rows.get(row["pool_id"])
        if old is None:
            continue
        changed = []
        for field in ("rw", "ba", "pipe_eta"):
            old_value = (old.get(field) or "").strip()
            new_value = (row.get(field) or "").strip()
            if old_value != new_value:
                changed.append((field, old_value, new_value))
        if not changed:
            continue
        if row["mlbam"] == MUNCY_ATH and {field for field, _, _ in changed} <= {"rw", "ba"}:
            reason = (
                "RW 314 and BA 276 read Max Muncy, Dodgers, age 36 and resolve to "
                "LAD 571970, who is not in the pool. Name-join attached those ranks "
                "to pool ATH Max Muncy 691777 by normalized name."
            )
            if muncy_as_athletics:
                reason = "unexpected Muncy difference while --muncy-as-athletics is on"
        else:
            detail = "; ".join(f"{field} join={old_value or 'blank'} ranked={new_value or 'blank'}" for field, old_value, new_value in changed)
            reason = f"mlbam assignment differs from the name-join: {detail}"
        diffs.append({
            "pool_id": row["pool_id"],
            "player": row["player"],
            "mlbam": row["mlbam"],
            "rw_join": (old.get("rw") or "").strip(),
            "rw_ranked": row["rw"],
            "ba_join": (old.get("ba") or "").strip(),
            "ba_ranked": row["ba"],
            "pipe_eta_join": (old.get("pipe_eta") or "").strip(),
            "pipe_eta_ranked": row["pipe_eta"],
            "reason": reason,
        })
    write_csv(
        DYN / "crosswalk_vs_namejoin.csv",
        ["pool_id", "player", "mlbam", "rw_join", "rw_ranked", "ba_join", "ba_ranked", "pipe_eta_join", "pipe_eta_ranked", "reason"],
        diffs,
    )

    def count(code, method):
        return sum(1 for row in resolved[code] if row["match_method"] == method)

    auto = count("rw", "auto") + count("ba", "auto")
    manual_n = count("rw", "manual") + count("ba", "manual")
    ranked_n = sum(1 for row in ranked if row["rw"] or row["ba"])
    outside = sum(1 for row in not_in_pool if row.get("mlbam"))
    blank = sum(1 for row in not_in_pool if not row.get("mlbam"))
    print(f"mode: {'muncy-as-athletics' if muncy_as_athletics else 'default-dodgers'}")
    print(f"list rows matched auto {auto} manual {manual_n}")
    print(f"  rw auto {count('rw', 'auto')} manual {count('rw', 'manual')} matched {len(resolved['rw'])} of {len(rw_rows)}")
    print(f"  ba auto {count('ba', 'auto')} manual {count('ba', 'manual')} matched {len(resolved['ba'])} of {len(ba_rows)}")
    print(f"not in pool {len(not_in_pool)} (matched outside pool {outside}; no candidate {blank})")
    print(f"unresolved {len(unresolved)}")
    print(f"ranked pool players {ranked_n} of {len(ranked)}")
    print(f"priced pool rows {len(pool)}")
    print(f"bio ages added beyond player_bio.csv: {len(added_ages)}")
    for row in added_ages:
        print(f"  {row['pool_id']} {row['name']} {row['mlbam']} age {row['age_2027-04-01']} ({row['source']})")
    print(f"crosswalk differences {len(diffs)}")
    print(f"leo de vries mlbam {leo}")
    print(f"prospect eligible {sum(1 for row in eligibility if row['prospect_eligible'] == '1')} of {len(eligibility)}")
    print("manual rows:")
    for row in read_csv(DYN / "manual_resolutions.csv"):
        applied = row["mlbam"]
        if muncy_as_athletics and n(row["name"]) == "max muncy":
            applied = f"{MUNCY_ATH} (file keeps {row['mlbam']})"
        print(f"  {row['list']} {row['rank']} {row['name']} -> {applied} | {row['note']}")
    if diffs:
        print("differences:")
        for row in diffs:
            print(f"  {row['pool_id']} {row['player']} rw {row['rw_join'] or '-'}->{row['rw_ranked'] or '-'} ba {row['ba_join'] or '-'}->{row['ba_ranked'] or '-'} eta {row['pipe_eta_join'] or '-'}->{row['pipe_eta_ranked'] or '-'}")
    return len(unresolved)


def main():
    parser = argparse.ArgumentParser(description="Build Stage A dynasty input files keyed by MLBAM.")
    parser.add_argument(
        "--muncy-as-athletics",
        action="store_true",
        help="Map both Max Muncy list rows to Athletics 691777 instead of Dodgers 571970.",
    )
    parser.add_argument(
        "--pool-src",
        default=str(POOL_SRC),
        help="priced pool CSV (default steamer/values_2027_steamer.csv), joined to the seed for id coverage",
    )
    args = parser.parse_args()
    unresolved = build(args.muncy_as_athletics, Path(args.pool_src))
    if unresolved:
        print(f"unresolved rows remain: {unresolved}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
