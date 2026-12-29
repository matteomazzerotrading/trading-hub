"""fetch_tassi.py — tassi, curve e inflazione per la sezione "Tassi e obbligazioni" → tassi.json

Fonti ufficiali e aperte: BCE (tasso sui depositi, decennali mensili di Italia e Germania, inflazione armonizzata),
Federal Reserve di New York (intervallo dei Fed funds), Tesoro USA (curva dei rendimenti). L'inflazione USA viene da
macro.json. Se una fonte non risponde resta il valore del giro precedente. I rendimenti di oggi dei titoli di Stato
europei li legge il sito al momento, come le altre quotazioni.
"""
import csv
import io
import json
import urllib.request
from datetime import datetime, timezone

OUT = 'tassi.json'
BCE = 'https://data-api.ecb.europa.eu/service/data/'


def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40) as r:
        return r.read().decode('utf-8-sig')


def bce(chiave, n):
    righe = csv.DictReader(io.StringIO(get(f'{BCE}{chiave}?lastNObservations={n}&format=csvdata&detail=dataonly')))
    return [[r['TIME_PERIOD'], round(float(r['OBS_VALUE']), 3)] for r in righe if r['OBS_VALUE'] not in ('', 'NaN')]


def bce_depositi():
    s, out = bce('FM/D.U2.EUR.4F.KR.DFR.LEV', 2600), []
    for d, v in s:                      # solo le date in cui il tasso cambia
        if not out or out[-1][1] != v:
            out.append([d, v])
    return out


def fed():
    x = json.loads(get('https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json'))['refRates'][0]
    return {'data': x['effectiveDate'], 'da': x['targetRateFrom'], 'a': x['targetRateTo'], 'effettivo': x['percentRate']}


def tesoro():
    a = datetime.now(timezone.utc).year
    for anno in (a, a - 1):             # nei primi giorni dell'anno il file nuovo è vuoto
        r = list(csv.DictReader(io.StringIO(get('https://home.treasury.gov/resource-center/data-chart-center/interest-rates/'
                 f'daily-treasury-rates.csv/{anno}/all?type=daily_treasury_yield_curve&field_tdr_date_value={anno}&_format=csv'))))
        if r:
            break
    x = r[0]
    m, g, y = x['Date'].split('/')
    nomi = {'3 Mo': 0.25, '1 Yr': 1, '2 Yr': 2, '3 Yr': 3, '5 Yr': 5, '7 Yr': 7, '10 Yr': 10, '20 Yr': 20, '30 Yr': 30}
    return {'data': f'{y}-{m}-{g}', 'curva': [[v, float(x[k])] for k, v in nomi.items() if x.get(k)]}


def cpi_usa():
    s = dict(json.load(open('macro.json', encoding='utf-8'))['cpi_us'])
    out = []
    for d, v in sorted(s.items()):
        p = f'{int(d[:4]) - 1}{d[4:]}'
        if p in s:
            out.append([d[:7], round((v / s[p] - 1) * 100, 1)])
    return out[-120:]


try:
    T = json.load(open(OUT, encoding='utf-8'))
except Exception:  # noqa: BLE001
    T = {}
for nome, f in {
    'bce_depositi': bce_depositi, 'fed': fed, 'usa': tesoro,
    'it10': lambda: bce('IRS/M.IT.L.L40.CI.0000.EUR.N.Z', 240), 'de10': lambda: bce('IRS/M.DE.L.L40.CI.0000.EUR.N.Z', 240),
    'infl_it': lambda: bce('HICP/M.IT.N.000000.4D0.ANR', 120), 'infl_eu': lambda: bce('HICP/M.U2.N.000000.4D0.ANR', 120),
    'infl_us': cpi_usa,
}.items():
    try:
        v = f()
        if v:
            T[nome] = v
            print(nome, 'ok', v[-1] if isinstance(v, list) else v)
    except Exception as e:  # noqa: BLE001
        print(f'::warning::{nome}: {e!r}')
T['aggiornato'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
json.dump(T, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
