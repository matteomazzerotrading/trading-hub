#!/usr/bin/env python3
"""Ricostruisce il valore di chiusura del portafoglio in giorni senza dato TradingView affidabile (PC spento, stima
fatta a mercato aperto). Uso: python scripts/ricostruisci_giorni.py 2026-11-27 2026-11-30

Metodo: si parte dalla fotografia TradingView più recente (valore di ogni posizione) e si torna indietro con le
chiusure di mercato (Yahoo). Per ogni giorno D il punto di riferimento è il primo punto successivo dello storico
(valore V_N): V(D) = V_N − Σ valore_i(N) × (1 − prezzo_i(D) / prezzo_i(N)), con le obbligazioni in euro anche al
cambio di quei giorni, come le azioni in euro (valutazione a mercato, come portfolio_online.py).
Guadagno e rendimento del giorno seguono la stessa variazione. Funziona solo se tra D e la fotografia non ci sono
operazioni (stesse quantità): altrimenti il giorno viene saltato.
"""
import json
import sys
from datetime import date, timedelta

import yfinance as yf

sys.path.insert(0, __import__('os').path.dirname(__file__))
import portfolio_online as po  # noqa: E402

SUFFISSI = {'MIL': '.MI', 'XETR': '.DE', 'EURONEXT': '.PA', 'LSE': '.L', 'BME': '.MC', 'SIX': '.SW'}


def simbolo_yahoo(p):
    if p.get('type') == 'bond':
        return None
    t = p['ticker'].replace('.', '-')
    return t + SUFFISSI.get(p['exchange'], '')


def main(giorni):
    d = po.load()
    snap = d['snapshot']
    S = snap['date']
    giorni = sorted(set(giorni), reverse=True)
    if any(g >= S for g in giorni):
        sys.exit(f'Si ricostruiscono solo giorni prima della fotografia ({S})')
    ops = [o for o in d.get('operazioni', []) if o['date'] > min(giorni)]
    if ops:
        sys.exit(f'Operazioni dopo {min(giorni)}: quantità diverse, nessuna ricostruzione ({ops[:3]})')

    inizio = (date.fromisoformat(min(giorni)) - timedelta(days=10)).isoformat()
    fine = (date.fromisoformat(S) + timedelta(days=3)).isoformat()
    ys = {p['ticker']: simbolo_yahoo(p) for p in d['positions']}
    chiusure = {}
    for t, y in ys.items():
        if not y:
            continue
        try:
            df = yf.download(y, start=inizio, end=fine, interval='1d', auto_adjust=False, progress=False)
            c = df['Close'].squeeze().dropna()
            chiusure[t] = {i.strftime('%Y-%m-%d'): float(v) for i, v in c.items()}
        except Exception as e:                                   # noqa: BLE001
            print(f'{t} ({y}): nessun dato ({e})')
    fxdf = yf.download('EURUSD=X', start=inizio, end=fine, interval='1d', auto_adjust=False, progress=False)
    fxr = {i.strftime('%Y-%m-%d'): float(v) for i, v in fxdf['Close'].squeeze().dropna().items()}

    def prezzo(t, g):                     # chiusura del giorno o dell'ultima seduta prima
        c = chiusure.get(t) or {}
        k = [x for x in c if x <= g]
        return c[max(k)] if k else None

    def cambio(g):                        # nella serie Yahoo la riga del giorno dopo è la chiusura del giorno
        k = sorted(x for x in fxr if x > g)
        return fxr[k[0]] if k else fxr[max(fxr)]

    def fattore(p, a, b):                 # variazione di valore della posizione dal giorno b al giorno a
        t = p['ticker']
        pa, pb = prezzo(t, a), prezzo(t, b)
        r = pa / pb if pa and pb else 1.0
        if p.get('curr') == 'EUR':
            r *= cambio(a) / cambio(b)
        return r

    for p in d['positions']:
        if p.get('type') != 'bond' and p['ticker'] not in chiusure:
            print(f"Attenzione: {p['ticker']} senza prezzi, considerato fermo")

    storia = {h['date']: h for h in d['history']}
    for g in giorni:
        N = min(x for x in storia if x > g)
        hN = storia[N]
        valN = {p['ticker']: snap['positions'][p['ticker']]['value_usd'] * fattore(p, N, S) for p in d['positions']}
        delta = sum(valN[p['ticker']] * (1 - fattore(p, g, N)) for p in d['positions'])
        V = round(hN['value'] - delta, 2)
        punto = {'date': g, 'value': V, 'source': 'ricostruito'}
        if hN.get('pl') is not None:
            punto['pl'] = round(hN['pl'] - delta, 2)
        if hN.get('perf') is not None:
            punto['perf'] = round(((1 + hN['perf'] / 100) * V / hN['value'] - 1) * 100, 2)
        prima = storia.get(g)
        storia[g] = punto
        print(f"{g}: {prima['value'] if prima else '—'} → {V} (riferimento {N}: {hN['value']})")
    d['history'] = [storia[k] for k in sorted(storia)]
    po.save(d)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == 'tutto':           # tutto lo storico a mercato: vedi ricostruisci_storico.py
        import ricostruisci_storico
        ricostruisci_storico.main()
    else:
        main(sys.argv[1:])
