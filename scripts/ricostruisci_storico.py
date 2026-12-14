#!/usr/bin/env python3
"""Ricostruisce a mercato tutto lo storico del portafoglio (portfolio.json → history), fino al giorno prima della
fotografia. Si avvia dal workflow "Ricostruisci giorni del portafoglio" con la parola `tutto`.

Per ogni giorno D dello storico:
  valore(D) = Σ quantità(D) × chiusura(D) × cambio EUR/USD(D) per i titoli in euro  +  liquidità(D)
  - quantità dalle operazioni (`operazioni`); chiusure da Yahoo, obbligazioni da data/obbligazioni_storico.json
  - liquidità(D) = capitale versato(D) − acquisti + vendite − commissioni + dividendi, con le operazioni in euro
    al cambio del loro giorno. Il capitale versato è quello di TradingView (valore − profitto di ogni punto).
    La liquidità ricostruita si allinea a quella di TradingView della fotografia con una correzione costante
    (differenze di conversione dei versamenti), che lo script stampa.
  - profitto(D) = valore(D) − capitale versato(D)
  - rendimento (perf): ponderato per il tempo, con i versamenti tolti giorno per giorno, concatenato all'indietro
    dal punto della fotografia, che resta com'è.
"""
import json
import os
import sys
from datetime import date, timedelta

import yfinance as yf

sys.path.insert(0, os.path.dirname(__file__))
import portfolio_online as po  # noqa: E402

SUFFISSI = {'MIL': '.MI', 'XETR': '.DE', 'EURONEXT': '.PA', 'LSE': '.L', 'BME': '.MC', 'SIX': '.SW'}
BOND_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'obbligazioni_storico.json')


def yahoo(ticker, exchange):
    return ticker.replace('.', '-') + SUFFISSI.get(exchange, '')


def ultimo(serie, g):
    """Valore del giorno g o dell'ultimo giorno prima."""
    k = [x for x in serie if x <= g]
    return serie[max(k)] if k else None


def main():
    d = po.load()
    snap = d['snapshot']
    S = snap['date']
    hist = d['history']
    giorni = [h['date'] for h in hist if h['date'] < S]
    if not giorni:
        sys.exit('Niente da ricostruire')
    ops = sorted(d['operazioni'], key=lambda o: o['date'])
    divs = d.get('dividends', [])
    bt = d.get('bond_terms', {})
    obblig = json.load(open(BOND_FILE, encoding='utf-8'))

    def valuta(o):
        if o.get('curr'):
            return o['curr']
        return (bt.get(o['ticker']) or {}).get('curr') or 'USD'

    def is_bond(t):
        return t in bt or t in obblig

    inizio = (date.fromisoformat(min(min(giorni), ops[0]['date'])) - timedelta(days=10)).isoformat()
    fine = (date.fromisoformat(S) + timedelta(days=3)).isoformat()

    fxdf = yf.download('EURUSD=X', start=inizio, end=fine, interval='1d', auto_adjust=False, progress=False)
    fxr = {i.strftime('%Y-%m-%d'): float(v) for i, v in fxdf['Close'].squeeze().dropna().items()}

    def cambio(g):                        # nella serie Yahoo la riga del giorno dopo è la chiusura del giorno
        if g == S:
            return snap['eurusd']
        k = sorted(x for x in fxr if x > g)
        return fxr[k[0]] if k else fxr[max(fxr)]

    # chiusure Yahoo di ogni titolo mai posseduto (non obbligazioni), con controllo di scala sui prezzi delle operazioni
    chiusure = {}
    for t, ex in sorted({(o['ticker'], o['exchange']) for o in ops}):
        if is_bond(t):
            chiusure[t] = obblig[t]
            continue
        y = yahoo(t, ex)
        df = yf.download(y, start=inizio, end=fine, interval='1d', auto_adjust=False, progress=False)
        c = {i.strftime('%Y-%m-%d'): float(v) for i, v in df['Close'].squeeze().dropna().items()}
        if not c:
            sys.exit(f'Nessun prezzo Yahoo per {t} ({y})')
        rapporti = sorted(o['price'] / ultimo(c, o['date']) for o in ops if o['ticker'] == t and ultimo(c, o['date']))
        scala = rapporti[len(rapporti) // 2] if rapporti else 1
        if not 0.5 < scala < 2:
            fattore = 10 ** round(__import__('math').log10(scala))
            print(f'{t} ({y}): prezzi Yahoo in scala diversa, ×{fattore}')
            c = {k: v * fattore for k, v in c.items()}
            scala /= fattore
        print(f'{t} ({y}): prezzo operazioni / chiusura Yahoo = {scala:.3f}')
        chiusure[t] = c

    capitale = {h['date']: h['value'] - h['pl'] for h in hist if h.get('pl') is not None}
    tv = snap['tradingview']['summary']
    capitale[S] = tv['total_value_usd'] - tv['total_pl_usd']

    def stato(g):
        """Quantità e liquidità (senza correzione) alla chiusura del giorno g."""
        qty, cassa = {}, capitale[g]
        for o in ops:
            if o['date'] > g:
                break
            fx = cambio(o['date']) if valuta(o) == 'EUR' else 1
            segno = 1 if o['side'] == 'buy' else -1
            qty[o['ticker']] = qty.get(o['ticker'], 0) + segno * o['qty']
            cassa -= segno * o['qty'] * o['price'] * fx + o.get('comm', 0) * fx
        cassa += sum(x['usd'] for x in divs if x['date'] <= g)
        return qty, cassa

    def titoli(g, qty):
        tot = 0.0
        for t, q in qty.items():
            if abs(q) < 1e-9:
                continue
            pr = ultimo(chiusure[t], g)
            if pr is None:
                # nessuna chiusura ancora (serie che parte dopo l'acquisto): prezzo dell'ultima operazione fino a g
                fatte = [o for o in ops if o['ticker'] == t and o['date'] <= g]
                if not fatte:
                    sys.exit(f'Manca il prezzo di {t} al {g}')
                pr = fatte[-1]['price']
                print(f'{t} al {g}: nessuna chiusura, prezzo dell\'operazione {pr}')
            o = next(o for o in ops if o['ticker'] == t)
            tot += q * pr * (cambio(g) if valuta(o) == 'EUR' else 1)
        return tot

    q_oggi, cassa_oggi = stato(S)
    correzione = tv['cash_usd'] - cassa_oggi
    print(f'Liquidità ricostruita alla fotografia {cassa_oggi:.2f}, TradingView {tv["cash_usd"]}: correzione {correzione:+.2f}')
    if abs(correzione) > 150:
        sys.exit('Correzione della liquidità troppo grande: controllare operazioni, dividendi e cambi')
    controllo = titoli(S, q_oggi) + tv['cash_usd']
    print(f'Controllo alla fotografia: ricostruito {controllo:.2f}, fotografia {d["summary"]["total_value_usd"]}')

    nuovi = {}
    for g in giorni:
        qty, cassa = stato(g)
        nuovi[g] = titoli(g, qty) + cassa + correzione

    # rendimento: concatenato all'indietro dal punto della fotografia
    punti = {h['date']: h for h in hist}
    seq = giorni + [S]
    valori = {**nuovi, S: punti[S]['value']}
    perf = {S: punti[S]['perf']}
    for i in range(len(seq) - 1, 0, -1):
        a, b = seq[i - 1], seq[i]
        flusso = capitale[b] - capitale[a]
        r = (valori[b] - flusso) / valori[a] - 1
        perf[a] = ((1 + perf[b] / 100) / (1 + r) - 1) * 100

    salti = []
    for g in giorni:
        h = punti[g]
        prima = h['value']
        h['value'] = round(nuovi[g], 2)
        h['pl'] = round(nuovi[g] - capitale[g], 2)
        h['perf'] = round(perf[g], 3)
        h['source'] = 'ricostruito'
        salti.append((abs(h['value'] - prima), g, prima, h['value']))
    d['history'] = [punti[k] for k in sorted(punti)]
    po.save(d)
    salti.sort(reverse=True)
    print(f'Ricostruiti {len(giorni)} giorni. Differenze più grandi rispetto a TradingView:')
    for x in salti[:8]:
        print(f'  {x[1]}: {x[2]} → {x[3]}')
    print(f'Primo punto {giorni[0]}: {punti[giorni[0]]}')


if __name__ == '__main__':
    main()
