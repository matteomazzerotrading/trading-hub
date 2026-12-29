#!/usr/bin/env python3
"""Aggiunge allo storico del portafoglio un titolo inserito su TradingView con operazioni passate.

Quando su TradingView si aggiungono operazioni con date passate, TradingView ricalcola tutta la sua storia, mentre lo
storico salvato del sito (portfolio.json → history) resta senza quel titolo fino al giorno in cui l'aggiornamento lo
ha letto: lì compare un salto finto (tutto il guadagno del titolo in un giorno). Questo script lo toglie aggiungendo
il titolo ai giorni precedenti, come fa TradingView: valore della posizione (quantità × chiusura) più la liquidità
che le sue operazioni hanno mosso (acquisti, vendite al netto delle commissioni, dividendi). Il capitale versato non
cambia: TradingView paga gli acquisti con la liquidità del portafoglio.

Uso: python scripts/integra_operazioni.py TICKER SIMBOLO_YAHOO DATA_INGRESSO SALTO_USD
  DATA_INGRESSO  primo giorno dello storico che già comprende il titolo
  SALTO_USD      di quanto è salito quel giorno il valore TradingView per l'aggiunta del titolo (prima/dopo)
Per i titoli in euro si usa il cambio EUR/USD di ogni giorno (valutazione a mercato, come portfolio_online.py): il
valore della posizione al cambio del giorno, la liquidità di ogni operazione al cambio del giorno dell'operazione.
SALTO_USD serve solo da controllo.
"""
import sys
from datetime import date, timedelta

import yfinance as yf

sys.path.insert(0, __import__('os').path.dirname(__file__))
import portfolio_online as po  # noqa: E402


def main(ticker, simbolo, ingresso, salto):
    d = po.load()
    ops = sorted((o for o in d.get('operazioni', []) if o['ticker'] == ticker), key=lambda o: o['date'])
    divs = [x for x in d.get('dividends', []) if x['ticker'] == ticker]
    if not ops:
        sys.exit(f'Nessuna operazione per {ticker}')
    inizio = ops[0]['date']
    eur = ops[0].get('curr') == 'EUR'

    def flusso(o):                       # liquidità mossa dall'operazione, in valuta del titolo
        imp = o['qty'] * o['price']
        return -(imp + o.get('comm', 0)) if o['side'] == 'buy' else imp - o.get('comm', 0)

    da = (date.fromisoformat(inizio) - timedelta(days=10)).isoformat()
    fxr = {}
    if eur:
        fxdf = yf.download('EURUSD=X', start=da, end=(date.fromisoformat(ingresso) + timedelta(days=5)).isoformat(),
                           interval='1d', auto_adjust=False, progress=False)
        fxr = {i.strftime('%Y-%m-%d'): float(v) for i, v in fxdf['Close'].squeeze().dropna().items()}

    def cambio(g):                        # nella serie Yahoo la riga del giorno dopo è la chiusura del giorno
        if not eur:
            return 1.0
        k_ = sorted(x for x in fxr if x > g)
        return fxr[k_[0]] if k_ else fxr[max(fxr)]

    netto = sum(flusso(o) * cambio(o['date']) for o in ops if o['date'] <= ingresso)
    div_usd = sum(x['usd'] for x in divs if x['date'] <= ingresso)
    print(f'{ticker}: liquidità netta {netto:.2f} $, dividendi {div_usd:.2f} $ (salto indicato {salto})')

    df = yf.download(simbolo, start=da, end=ingresso, interval='1d', auto_adjust=False, progress=False)
    c = {i.strftime('%Y-%m-%d'): float(v) for i, v in df['Close'].squeeze().dropna().items()}
    if not c:
        sys.exit(f'Nessun prezzo per {simbolo}')

    def chiusura(g):
        k_ = [x for x in c if x <= g]
        return c[max(k_)] if k_ else None

    h = d['history']
    agg = []
    for p in h:
        g = p['date']
        if g < inizio or g >= ingresso:
            agg.append(0.0)
            continue
        q = sum((o['qty'] if o['side'] == 'buy' else -o['qty']) for o in ops if o['date'] <= g)
        liq = sum(flusso(o) * cambio(o['date']) for o in ops if o['date'] <= g) + sum(x['usd'] for x in divs if x['date'] <= g)
        pr = chiusura(g)
        if q and pr is None:
            sys.exit(f'Manca il prezzo di {simbolo} al {g}')
        agg.append((q * pr * cambio(g) if q else 0.0) + liq)

    # rendimento: il rapporto giornaliero di TradingView (r = guadagno del giorno / (valore del giorno prima +
    # versamento)) si corregge per l'effetto del titolo e si concatena in avanti dal primo acquisto; i giorni prima
    # non cambiano
    vecchi = [(p['value'], p.get('pl')) for p in h]
    vecchi_perf = [p.get('perf') for p in h]
    for i, p in enumerate(h):
        if agg[i]:
            p['value'] = round(p['value'] + agg[i], 2)
            if p.get('pl') is not None:
                p['pl'] = round(p['pl'] + agg[i], 2)
    i_in = next(i for i, p in enumerate(h) if p['date'] >= ingresso)
    for i in range(1, i_in):
        if not agg[i] and not agg[i - 1]:
            continue
        a, b = h[i - 1], h[i]
        if None in (vecchi_perf[i - 1], vecchi_perf[i], a.get('perf'), a.get('pl'), b.get('pl')):
            continue
        (va, pla), (vb, plb) = vecchi[i - 1], vecchi[i]
        F = (vb - plb) - (va - pla)
        r_old = (plb - pla) / (va + F) if va + F > 0 else 0
        r_new = (b['pl'] - a['pl']) / (a['value'] + F) if a['value'] + F > 0 else 0
        rapporto_tv = (1 + vecchi_perf[i] / 100) / (1 + vecchi_perf[i - 1] / 100)
        b['perf'] = round(((1 + a['perf'] / 100) * rapporto_tv * (1 + r_new) / (1 + r_old) - 1) * 100, 3)
    print(f"Rendimento il giorno prima dell'ingresso: {h[i_in - 1]['perf']} (TradingView il giorno d'ingresso: {h[i_in]['perf']})")
    po.save(d)
    print(f'Giorni corretti: {sum(1 for x in agg if x)} (dal {inizio} al giorno prima del {ingresso})')


if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    t, s, g, j = sys.argv[1:]
    main(t, s, g, float(j))
