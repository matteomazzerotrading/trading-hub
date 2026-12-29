#!/usr/bin/env python3
"""Quotazioni delle obbligazioni in portafoglio → obbligazioni.json (workflow obbligazioni.yml).

TradingView non dà ai siti i prezzi di questi titoli: si leggono dalla scheda pubblica di Borsa Italiana (MOT per i BTP,
EuroTLX per gli altri), la stessa fonte della stima serale. Per ogni titolo: ultimo contratto con ora e variazione sul
riferimento della seduta prima; se oggi non ci sono scambi, il prezzo di riferimento. Un titolo che non risponde resta
com'era. `storia` ha una chiusura al giorno: fino al 14 dicembre 2026 ricostruita (data/obbligazioni_storico.json),
poi quella letta qui.
"""
import html
import json
import os
import re
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

RADICE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILE = os.path.join(RADICE, 'obbligazioni.json')
URL = 'https://www.borsaitaliana.it/borsa/obbligazioni/{}/scheda/{}.html?lang=it'
ROMA = ZoneInfo('Europe/Rome')


def num(s):
    s = re.sub(r'[^\d,.\-+]', '', s or '').replace('.', '').replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return None


def leggi(pagina):
    """Prezzo, variazione e ora da una scheda. Restituisce None se non c'è nessun prezzo."""
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', pagina)))
    m = re.search(r'-formatPrice">\s*<strong>([^<]*)</strong>', pagina)
    v = re.search(r'-percPrice">\s*<strong>([^<]*)</strong>', pagina)
    o = re.search(r'Ultimo Contratto:\s*(\d\d)/(\d\d)/(\d\d)\s+(\d\d)\.(\d\d)', t)
    prezzo = num(m.group(1)) if m else None
    if prezzo and o:
        g, me, a, h, mi = o.groups()
        return {'prezzo': prezzo, 'var': num(v.group(1)) if v else None, 'seduta': f'20{a}-{me}-{g}', 'ora': f'{h}:{mi}', 'tipo': 'contratto'}
    # nessuno scambio: riferimento di oggi, confrontato con quello datato della seduta prima
    datato = re.search(r'Prezzo di riferimento\s+([\d.,]+)\s+Data di riferimento\s+(\d\d)/(\d\d)/(\d{4})', t)
    tutti = [num(x) for x in re.findall(r'Prezzo di riferimento\s+([\d.,]+)', t)]
    if not datato or not tutti:
        return None
    prima, giorno = num(datato.group(1)), f'{datato.group(4)}-{datato.group(3)}-{datato.group(2)}'
    oggi = datetime.now(ROMA).strftime('%Y-%m-%d')
    if tutti[0] and prima and tutti[0] != prima and giorno < oggi:
        return {'prezzo': tutti[0], 'var': round((tutti[0] / prima - 1) * 100, 2), 'seduta': oggi, 'ora': None, 'tipo': 'riferimento'}
    return {'prezzo': prima, 'var': None, 'seduta': giorno, 'ora': None, 'tipo': 'riferimento'}


def scarica(isin):
    mercati = ['mot/btp', 'eurotlx', 'mot/obbligazioni-euro'] if isin.startswith('IT') else ['eurotlx', 'mot/obbligazioni-euro', 'mot/btp']
    for m in mercati:
        try:
            rq = urllib.request.Request(URL.format(m, isin), headers={'User-Agent': 'Mozilla/5.0'})
            p = urllib.request.urlopen(rq, timeout=25).read().decode('utf-8', 'replace')
        except Exception as e:                              # noqa: BLE001
            print(f'{isin} {m}: {e}')
            continue
        r = leggi(p) if isin in p and 'summary-value' in p else None
        if r:
            return r
    return None


def main():
    port = json.load(open(os.path.join(RADICE, 'portafoglio.json'), encoding='utf-8'))
    try:
        out = json.load(open(FILE, encoding='utf-8'))
    except FileNotFoundError:
        out = {'titoli': {}, 'storia': {}}
    snap = port.get('snapshot') or {}
    isin = [p['ticker'] for p in port['positions'] if p.get('type') == 'bond']
    letti = 0
    for t in isin:
        r, vecchio = scarica(t), out['titoli'].get(t)
        st = dict(out['storia'].get(t) or [])
        ref = (snap.get('positions') or {}).get(t) or {}
        if r:
            atteso = (vecchio or {}).get('prezzo') or ref.get('price')
            if atteso and abs(r['prezzo'] / atteso - 1) > .12:   # quasi certamente un errore di lettura
                print(f'{t}: {r["prezzo"]} troppo lontano da {atteso}, scartato')
            else:
                out['titoli'][t] = r
                st[r['seduta']] = r['prezzo']
                letti += 1
                print(t, r)
        out['storia'][t] = sorted(st.items())[-270:]
    out['titoli'] = {t: r for t, r in out['titoli'].items() if t in isin}
    out['storia'] = {t: r for t, r in out['storia'].items() if t in isin}
    if not letti:
        raise SystemExit('Nessun prezzo letto da Borsa Italiana: il file resta com\'era')
    out['aggiornato'] = datetime.now(ROMA).isoformat(timespec='minutes')
    out['fonte'] = 'Borsa Italiana, dati ritardati'
    json.dump(out, open(FILE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
