# Turns a Bank of England database CSV export into rates.json (the static snapshot
# the rates page and its compare tool use). No live feed: refresh it monthly, after
# the Bank publishes (5th working day), then re-run build_guides.py.
#
# 1. Download from the Bank of England database (CSV, "Series codes" as column
#    headings) the series below, from Jan 2024 to now, into data/boe-quoted-rates.csv:
#    IUMZICQ,IUMBV34,IUMZICR,IUMB482,IUM2WTL,IUMZO27,IUMBV42,IUMZO28,IUM5WTL,IUMTLMV
# 2. python3 update_rates.py && python3 build_guides.py
#
# Licence: Bank of England database data is under the Open Government Licence v3.0.
import csv, json, os
from datetime import datetime
HERE = os.path.dirname(os.path.abspath(__file__))
KEYS = {'IUMZICQ': 'fix2_60', 'IUMBV34': 'fix2_75', 'IUMZICR': 'fix2_85', 'IUMB482': 'fix2_90',
        'IUM2WTL': 'fix2_95', 'IUMZO27': 'fix5_60', 'IUMBV42': 'fix5_75', 'IUMZO28': 'fix5_90',
        'IUM5WTL': 'fix5_95', 'IUMTLMV': 'svr'}

rows = list(csv.DictReader(open(f'{HERE}/data/boe-quoted-rates.csv')))
months = [datetime.strptime(r['DATE'], '%d %b %Y').strftime('%Y-%m') for r in rows]
num = lambda v: None if v.strip() in ('', '..') else float(v)
out = {
    'source': 'Bank of England, quoted household interest rates (monthly average, not seasonally adjusted)',
    'licence': 'Contains public sector information licensed under the Open Government Licence v3.0.',
    'latest': months[-1],
    'months': months,
    'series': {KEYS[c]: [num(r[c]) for r in rows] for c in KEYS},
}
json.dump(out, open(f'{HERE}/rates.json', 'w'), indent=1)
print('latest', out['latest'], {k: v[-1] for k, v in out['series'].items()})
