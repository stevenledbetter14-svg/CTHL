/* CTHL Auction Manager data file: data/future-stars-2027.js
   FUTURE_STARS_2027: Future Stars page ranking, rookie status, NPB/KBO lines and the preseason feature.
   Draft 2026-12-09 by Eno Saris, spec /workspace/db2027/specs/future-stars-spec-2026-12-08.md (+ amendments 1 and 2). Zuck to review and adopt.
   51 provisional pool Future Stars + Kaima Taira (NPB) and Alec Gamboa (KBO) as NR. No AL ROY odds board in this build.
   Values only: no code. */
const FUTURE_STARS_2027 = {
 "meta": {
  "status": "provisional",
  "label": "Provisional ranking until 2027 lists publish.",
  "sources": {
   "pipeline": {
    "name": "MLB Pipeline (Jim Callis & Jonathan Mayo)",
    "published": true,
    "asOf": "2026-11-11",
    "weight": 1.0,
    "provisionalOnly": false
   },
   "wilson": {
    "name": "Prospects361 (Rich Wilson)",
    "published": false,
    "asOf": null,
    "weight": 1.0,
    "provisionalOnly": false
   },
   "law": {
    "name": "The Athletic (Keith Law)",
    "published": false,
    "asOf": null,
    "weight": 1.0,
    "provisionalOnly": false
   },
   "br": {
    "name": "Bleacher Report (Joel Reuter)",
    "published": true,
    "asOf": "2026-11-09",
    "weight": 0.75,
    "provisionalOnly": true
   }
  },
  "missingRank": 125,
  "showFeaturePlaceholder": false,
  "noRoyBoard": true,
  "note": "Ranks from prospects/cthl_top100_provisional.csv via specs/future-stars-mockup/build/fs-provisional-al.json (Eno 2026-12-08). displayRank renumbers the 51 pool Future Stars; Gamboa and Taira are NR (displayRank null), placed last alphabetically. Provisional ranks reflect the 11/11 Pipeline list; the final 2026 Pipeline Top 100 was swept 12/6 and is not yet re-ranked here."
 },
 "players": {
  "pdc823df": {
   "mlbam": 808265,
   "ranks": {
    "pipeline": 2,
    "wilson": null,
    "law": null,
    "br": 2
   },
   "avg": 2.0,
   "displayRank": 1,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p218e0b7": {
   "mlbam": 815888,
   "ranks": {
    "pipeline": 3,
    "wilson": null,
    "law": null,
    "br": 4
   },
   "avg": 3.43,
   "displayRank": 2,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p8604871": {
   "mlbam": 807739,
   "ranks": {
    "pipeline": 5,
    "wilson": null,
    "law": null,
    "br": 7
   },
   "avg": 5.86,
   "displayRank": 3,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 35.7,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pb8dee08": {
   "mlbam": 806964,
   "ranks": {
    "pipeline": 8,
    "wilson": null,
    "law": null,
    "br": 10
   },
   "avg": 8.86,
   "displayRank": 4,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p6587b4a": {
   "mlbam": 815549,
   "ranks": {
    "pipeline": 11,
    "wilson": null,
    "law": null,
    "br": 9
   },
   "avg": 10.14,
   "displayRank": 5,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p6ccee2a": {
   "mlbam": 815690,
   "ranks": {
    "pipeline": 12,
    "wilson": null,
    "law": null,
    "br": 12
   },
   "avg": 12.0,
   "displayRank": 6,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p8985064": {
   "mlbam": 815394,
   "ranks": {
    "pipeline": 16,
    "wilson": null,
    "law": null,
    "br": 8
   },
   "avg": 12.57,
   "displayRank": 7,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p96f7374": {
   "mlbam": 800604,
   "ranks": {
    "pipeline": 14,
    "wilson": null,
    "law": null,
    "br": 11
   },
   "avg": 12.71,
   "displayRank": 8,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p6377140": {
   "mlbam": 805805,
   "ranks": {
    "pipeline": 13,
    "wilson": null,
    "law": null,
    "br": 14
   },
   "avg": 13.43,
   "displayRank": 9,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 84,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p5b997e0": {
   "mlbam": 822518,
   "ranks": {
    "pipeline": 18,
    "wilson": null,
    "law": null,
    "br": 20
   },
   "avg": 18.86,
   "displayRank": 10,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pf12b4da": {
   "mlbam": 806252,
   "ranks": {
    "pipeline": 29,
    "wilson": null,
    "law": null,
    "br": 18
   },
   "avg": 24.29,
   "displayRank": 11,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p5d22ea3": {
   "mlbam": 815352,
   "ranks": {
    "pipeline": 27,
    "wilson": null,
    "law": null,
    "br": 25
   },
   "avg": 26.14,
   "displayRank": 12,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p4da2d2a": {
   "mlbam": 814307,
   "ranks": {
    "pipeline": 26,
    "wilson": null,
    "law": null,
    "br": 29
   },
   "avg": 27.29,
   "displayRank": 13,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p9c8df46": {
   "mlbam": 828098,
   "ranks": {
    "pipeline": 24,
    "wilson": null,
    "law": null,
    "br": 40
   },
   "avg": 30.86,
   "displayRank": 14,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pd788ba9": {
   "mlbam": 809254,
   "ranks": {
    "pipeline": 45,
    "wilson": null,
    "law": null,
    "br": 22
   },
   "avg": 35.14,
   "displayRank": 15,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pe8c1474": {
   "mlbam": 701785,
   "ranks": {
    "pipeline": 31,
    "wilson": null,
    "law": null,
    "br": 43
   },
   "avg": 36.14,
   "displayRank": 16,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 117,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pec92b6a": {
   "mlbam": 805796,
   "ranks": {
    "pipeline": 34,
    "wilson": null,
    "law": null,
    "br": 41
   },
   "avg": 37.0,
   "displayRank": 17,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pf692abd": {
   "mlbam": 830402,
   "ranks": {
    "pipeline": 50,
    "wilson": null,
    "law": null,
    "br": 21
   },
   "avg": 37.57,
   "displayRank": 18,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pf92e233": {
   "mlbam": 703155,
   "ranks": {
    "pipeline": 53,
    "wilson": null,
    "law": null,
    "br": 17
   },
   "avg": 37.57,
   "displayRank": 19,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 52,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p401500c": {
   "mlbam": 805207,
   "ranks": {
    "pipeline": 46,
    "wilson": null,
    "law": null,
    "br": 38
   },
   "avg": 42.57,
   "displayRank": 20,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pec2d29a": {
   "mlbam": 835727,
   "ranks": {
    "pipeline": 36,
    "wilson": null,
    "law": null,
    "br": 52
   },
   "avg": 42.86,
   "displayRank": 21,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p107a42d": {
   "mlbam": 803285,
   "ranks": {
    "pipeline": 42,
    "wilson": null,
    "law": null,
    "br": 44
   },
   "avg": 42.86,
   "displayRank": 22,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pe44441f": {
   "mlbam": 806039,
   "ranks": {
    "pipeline": 37,
    "wilson": null,
    "law": null,
    "br": 54
   },
   "avg": 44.29,
   "displayRank": 23,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p9e1a8ef": {
   "mlbam": 800614,
   "ranks": {
    "pipeline": 44,
    "wilson": null,
    "law": null,
    "br": 49
   },
   "avg": 46.14,
   "displayRank": 24,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p981785f": {
   "mlbam": 701364,
   "ranks": {
    "pipeline": 55,
    "wilson": null,
    "law": null,
    "br": 39
   },
   "avg": 48.14,
   "displayRank": 25,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p3f9d52f": {
   "mlbam": 703197,
   "ranks": {
    "pipeline": 41,
    "wilson": null,
    "law": null,
    "br": 62
   },
   "avg": 50.0,
   "displayRank": 26,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 35,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pbdcc0c5": {
   "mlbam": 815785,
   "ranks": {
    "pipeline": 67,
    "wilson": null,
    "law": null,
    "br": 48
   },
   "avg": 58.86,
   "displayRank": 27,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p98c595e": {
   "mlbam": 806958,
   "ranks": {
    "pipeline": 60,
    "wilson": null,
    "law": null,
    "br": 60
   },
   "avg": 60.0,
   "displayRank": 28,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pe590e36": {
   "mlbam": 807083,
   "ranks": {
    "pipeline": 63,
    "wilson": null,
    "law": null,
    "br": 58
   },
   "avg": 60.86,
   "displayRank": 29,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pe7b3e25": {
   "mlbam": 804530,
   "ranks": {
    "pipeline": 69,
    "wilson": null,
    "law": null,
    "br": 56
   },
   "avg": 63.43,
   "displayRank": 30,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p4eb24eb": {
   "mlbam": 701339,
   "ranks": {
    "pipeline": 54,
    "wilson": null,
    "law": null,
    "br": 83
   },
   "avg": 66.43,
   "displayRank": 31,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "paa66b20": {
   "mlbam": 821181,
   "ranks": {
    "pipeline": 74,
    "wilson": null,
    "law": null,
    "br": 57
   },
   "avg": 66.71,
   "displayRank": 32,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p48b4a89": {
   "mlbam": 825412,
   "ranks": {
    "pipeline": 76,
    "wilson": null,
    "law": null,
    "br": 64
   },
   "avg": 70.86,
   "displayRank": 33,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p6322366": {
   "mlbam": 828237,
   "ranks": {
    "pipeline": 75,
    "wilson": null,
    "law": null,
    "br": 72
   },
   "avg": 73.71,
   "displayRank": 34,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pa7773b6": {
   "mlbam": 828076,
   "ranks": {
    "pipeline": 78,
    "wilson": null,
    "law": null,
    "br": 68
   },
   "avg": 73.71,
   "displayRank": 35,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pdb965ac": {
   "mlbam": 829037,
   "ranks": {
    "pipeline": 72,
    "wilson": null,
    "law": null,
    "br": 79
   },
   "avg": 75.0,
   "displayRank": 36,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "paee17af": {
   "mlbam": 821100,
   "ranks": {
    "pipeline": 71,
    "wilson": null,
    "law": null,
    "br": 87
   },
   "avg": 77.86,
   "displayRank": 37,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p1f82226": {
   "mlbam": 806071,
   "ranks": {
    "pipeline": 83,
    "wilson": null,
    "law": null,
    "br": 73
   },
   "avg": 78.71,
   "displayRank": 38,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pbcda75c": {
   "mlbam": 807291,
   "ranks": {
    "pipeline": 70,
    "wilson": null,
    "law": null,
    "br": 92
   },
   "avg": 79.43,
   "displayRank": 39,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p648780b": {
   "mlbam": 800522,
   "ranks": {
    "pipeline": 86,
    "wilson": null,
    "law": null,
    "br": 74
   },
   "avg": 80.86,
   "displayRank": 40,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p0a2b0d2": {
   "mlbam": 702610,
   "ranks": {
    "pipeline": 95,
    "wilson": null,
    "law": null,
    "br": 67
   },
   "avg": 83.0,
   "displayRank": 41,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p1dc013e": {
   "mlbam": 815843,
   "ranks": {
    "pipeline": 82,
    "wilson": null,
    "law": null,
    "br": 95
   },
   "avg": 87.57,
   "displayRank": 42,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p1b4580e": {
   "mlbam": 828685,
   "ranks": {
    "pipeline": 97,
    "wilson": null,
    "law": null,
    "br": 76
   },
   "avg": 88.0,
   "displayRank": 43,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p64ab4f3": {
   "mlbam": 689981,
   "ranks": {
    "pipeline": 64,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": 90.14,
   "displayRank": 44,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 4.3,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pebe4773": {
   "mlbam": 826061,
   "ranks": {
    "pipeline": 91,
    "wilson": null,
    "law": null,
    "br": 97
   },
   "avg": 93.57,
   "displayRank": 45,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pe569e5e": {
   "mlbam": 815832,
   "ranks": {
    "pipeline": 100,
    "wilson": null,
    "law": null,
    "br": 94
   },
   "avg": 97.43,
   "displayRank": 46,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p11c3db1": {
   "mlbam": 820986,
   "ranks": {
    "pipeline": 98,
    "wilson": null,
    "law": null,
    "br": 99
   },
   "avg": 98.43,
   "displayRank": 47,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p148428a": {
   "mlbam": 815814,
   "ranks": {
    "pipeline": 81,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": 99.86,
   "displayRank": 48,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p7a605a9": {
   "mlbam": 691181,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": 70
   },
   "avg": 101.43,
   "displayRank": 49,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 45,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pa5fd453": {
   "mlbam": 804526,
   "ranks": {
    "pipeline": 90,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": 105.0,
   "displayRank": 50,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p928a216": {
   "mlbam": 827267,
   "ranks": {
    "pipeline": 92,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": 106.14,
   "displayRank": 51,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "CARDS.s MLB rows (all seasons on the box)",
    "checked": "2026-12-09"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "pb0ae48e": {
   "mlbam": 687941,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 33.0,
    "serviceDays": null,
    "source": "MLB Stats API 2026 (33.0 IP); Baseball-Reference Register: rookie status intact through 2027; service days not independently verified",
    "checked": "2026-12-09"
   },
   "intlLeague": "KBO",
   "intl2026": null,
   "intlLastSeason": {
    "year": 2025,
    "league": "KBO",
    "team": "Lotte Giants",
    "kind": "P",
    "line": {
     "G": null,
     "GS": 19,
     "IP": "108.0",
     "W": 7,
     "L": 8,
     "SV": null,
     "ERA": "3.58",
     "K": 117,
     "BB": 49,
     "WHIP": null
    },
    "source": "Baseball-Reference Register (gamboa000ale), per writeups/npb-kbo-al-signees-2027.csv",
    "note": "No 2026 KBO season. Gamboa pitched for BOS in 2026 (21 G, 33.0 IP, 1.91 ERA); show it from his CARDS.s MLB row."
   }
  },
  "p594ec5d": {
   "mlbam": 838343,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0,
    "serviceDays": null,
    "source": "Stats API: no MLB stats; NPB service does not count",
    "checked": "2026-12-09"
   },
   "intlLeague": "NPB",
   "intl2026": {
    "league": "NPB",
    "team": "Seibu",
    "kind": "P",
    "line": {
     "G": 23,
     "GS": null,
     "IP": "146.0",
     "W": 12,
     "L": 5,
     "SV": null,
     "ERA": "1.36",
     "K": 141,
     "BB": 45,
     "WHIP": null
    },
    "source": "NPB.jp player page https://npb.jp/bis/eng/players/31035136.html, note n6453f6639e"
   }
  },
  "pf977fae": {
   "mlbam": 701689,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/701689: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-11"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p344d7a8": {
   "mlbam": 829398,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/829398: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-24"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p129da74": {
   "mlbam": 695722,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/695722: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-24"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p2346c02": {
   "mlbam": 825927,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/825927: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-24"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p164f049": {
   "mlbam": 805127,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/805127: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-24"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p48b0944": {
   "mlbam": 829769,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/829769: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-24"
   },
   "intlLeague": null,
   "intl2026": null
  },
  "p507727b": {
   "mlbam": 814450,
   "ranks": {
    "pipeline": null,
    "wilson": null,
    "law": null,
    "br": null
   },
   "avg": null,
   "displayRank": null,
   "rookie2027": "Y",
   "rookieBasis": {
    "mlbAB": 0,
    "mlbIP": 0.0,
    "serviceDays": null,
    "source": "MLB Stats API people/814450: no MLB debut; CARDS.s has minor league rows only",
    "checked": "2026-12-26"
   },
   "intlLeague": null,
   "intl2026": null
  }
 },
 "feature": {
  "kicker": "PRESEASON FEATURE",
  "title": "Building a dynasty: why spend 2027 money on a 2028 player?",
  "byline": "CTHL · Preseason 2027",
  "intro": [
   "In CTHL, you are building a dynasty. Every team can keep up to five players, which turns a cheap stash today into the foundation of a perennial contender for the next four or five seasons.",
   "That is the whole intention behind the Future Stars list and rankings below. They are not just a rundown of prospects who might help in 2027—they are a tool for building your franchise's foundation. The goal is locking in elite talent before the rest of the league has to pay $35 or $45 for it—landing the next Randy Johnson, Mike Trout, Aaron Judge, or José Ramírez while they still cost single digits.",
   "That is the trade-off behind spending 2027 money on a 2028 player. Owners who think long term will sacrifice one or two bench spots—sometimes more—to stash Future Stars and top prospects. A roster spot that sits quiet this season can pay you back with a bargain stud for the next several years. Some of the players below will debut and help right away in 2027; others will spend most of the year in the minors or arrive late and pay off in 2028 and beyond. In a keeper league, that patience is how you stay ahead of the room."
  ],
  "factboxTitle": "2027 AL rookie class — at a glance",
  "factbox": [
   {
    "label": "Top of the Future Stars ranking",
    "value": "Franklin Arias (BOS), Leo De Vries (ATH), Kade Anderson (SEA), Sebastian Walcott (TEX), Ryan Sloan (SEA), Theo Gillen (TBR)"
   },
   {
    "label": "NPB/KBO signees",
    "value": "2: Kaima Taira (TOR, NPB Seibu), Alec Gamboa (BOS, KBO Lotte, 2025)"
   },
   {
    "label": "Writers' consensus impact debuts",
    "value": "Kade Anderson (SEA), Franklin Arias (BOS), Ryan Sloan (SEA), Walker Jenkins (MIN)"
   }
  ],
  "narrative": [
   "The headliners start in Seattle. Kade Anderson (Mariners), the third overall pick in 2025 out of LSU, won MLB Pipeline's Pitching Prospect of the Year and jumped from Double-A to seven big league starts, finishing with 10.1 scoreless innings over his last two. A Rookie of the Year front-runner, MLB.com's Daniel Kramer reports the Mariners plan to open with him in the rotation. Franklin Arias (Red Sox) is the bat with the most buzz: Eastern League MVP, in Triple-A at 20, and a .323/.400/.557 line with 25 homers in 117 games. His arrival in 2027 is highly anticipated.",
   "Seattle may not be done. Ryan Sloan (Mariners) could arrive \"at any point\" next year, according to Jerry Dipoto. Two more headliners come with medical asterisks. Leo De Vries (A's) played all of 2026 at Double-A as a 19-year-old (.836 OPS, 13 homers, 34 steals in 93 games) but had surgery on a torn right shoulder labrum, and The Athletic's Jim Bowden notes he will still be recovering at the start of the season. Sebastian Walcott (Rangers) lost a likely starting job to internal brace surgery on his throwing elbow, then hit .325/.401/.590 once he could DH and topped Jim Callis' Arizona Fall League Top 30. ",
   "The depth is where this class could earn its place. Walker Jenkins (Twins) hit .323/.417/.559 in 73 minor league games before a 26-game debut, and Pipeline expects him in the lineup from Opening Day, though he has never topped 100 games. Kaelen Culpepper (Twins) also stayed under the rookie limits after his stretch-run call-up. Ralphy Velazquez (Guardians), whom Pipeline calls baseball's best first base prospect, hit 29 homers across Double-A and Triple-A at 21. Caleb Bonemer (White Sox) led the minors with 69 extra-base hits, and Lazaro Montes (Mariners), Grey's \"Big Blaster,\" got a 21-game look in Seattle. Theo Gillen (Rays), the 18th overall pick in 2024, broke out at 20 with a .315/.419/.546 line, 22 homers and 44 steals between High-A and Double-A. He is viewed as on track to become a star, and maybe as soon as this season. Ike Irish (Orioles), the 19th overall pick in 2025 out of Auburn, hit .286/.388/.528 with 16 homers and 20 steals in 76 High-A games before a torn meniscus in late July, then hit .328/.439/.507 in 18 Arizona Fall League games. The arms run deep too: River Ryan (Tigers), acquired in the Skubal deal, has a rotation chance out of the gate, and Joseph Dzierwa (Orioles) posted a 149-to-30 strikeout-to-walk ratio in 131 Double-A innings.",
   "The international wave is smaller than last year's, but it has the most unusual pitcher in the class. Kaima Taira (Blue Jays) signed for five years and $80 million out of Seibu after posting a 1.36 ERA over 146 innings, the best mark in NPB. He is listed at 5-foot-8 and about 220 pounds, averaged just under 96 mph on his fastball while touching 99-plus, and threw eight different pitches. The caution, from MLBTR's Darragh McDonald: he \"only has two seasons of experience as a starter, which weren't even consecutive.\" Boston has a quieter arrival. Alec Gamboa left the Dodgers' system for the KBO's Lotte Giants in 2025 and made 19 starts with a 3.58 ERA, then posted a 1.91 ERA over 33 big league innings in 2026 while staying rookie-eligible."
  ],
  "sources": [
   "Andrew Simon, \"Does 2026 boast an all-time great rookie class?\", MLB.com, 2026-11-10 — https://www.mlb.com/news/best-rookie-classes-in-mlb-since-1947-c295885062",
   "Jonathan Mayo & Jim Callis, \"2027 Rookie of the Year candidates for each team\", MLB.com/MLB Pipeline, 2026-11-10 — https://www.mlb.com/news/each-team-2027-rookie-of-the-year-candidate (bank notes n92cceefc4e, n79c732d321, n34ce973044, n53c8db3f14, n29c76fd02b, nbd79815c9b, ne79909ecd7, n20d658cd8a, n2bfc419908, n4903e5351e, n173cf21d01, n6b9005f520)",
   "Daniel Kramer, MLB.com, 2026-11-18 (Mariners rotation; note ne49eb98c5b)",
   "Grey, Razzball rookie posts, 2026-10-26 / 11-02 / 11-05 / 11-08 (notes n50250a5302, n1a3fbd0042, ncebead4ebe, n13dbdbe05c)",
   "BR Bullpen, Kade Anderson (note n3ff9327316)",
   "Rich Wilson, Prospect361 Red Sox (2026-12-04, n222fd8ea45) and Twins (2026-11-10, ne034769dd2) top prospects",
   "The Itch, Razzball 2027 Red Sox Top 10, 2026-11-15 (n6e8fccd92b)",
   "Steve Adams, MLB Trade Rumors, 2026-11-18 (n398b81750f); Ryan Divish, The Seattle Times, 2026-11-19 (n6769019643)",
   "Jim Bowden, The Athletic, 2026-11-19 (bank note naf5594a2ac; previously ingested, not read for this draft); Jacob Milham, Pitcher List, 2026-11-20 (n483fc65fe5)",
   "Jim Callis, MLB Pipeline AFL Top 30, 2026-11-20 (na4fe483ec3)",
   "MLB Stats API 2026 line, Lazaro Montes (n747008ad65); Future Stars spec 2026-12-08 §4–5 (provisional ranking, rookie limits)",
   "Keegan Matheson, MLB.com, 2026-11-27 (n4875cb9a71); David Adler, MLB.com, 2026-11-24 (na7b2adaeb4); Darragh McDonald, MLB Trade Rumors, 2026-11-27 (new note); NPB.jp Taira page (n6453f6639e)",
   "Steve Adams, MLB Trade Rumors, 2026-05-04; Jacob Roy, Over the Monster, 2026-08-26; Baseball-Reference Register (Gamboa)"
  ],
  "note": "Text is verbatim from Steven's edited OneDrive doc (CoworkOS/Fantasy Baseball/2027 AL Rookie Class Feature - DRAFT.docx, modified 2026-12-09 5:58 PM ET). Do not edit or correct it."
 }
};
