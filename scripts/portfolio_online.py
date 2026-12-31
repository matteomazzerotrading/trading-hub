#!/usr/bin/env python3
"""
portfolio_online.py — valutazione a mercato di portfolio.json.

Il valore del portafoglio è calcolato a mercato: ogni posizione vale quantità × chiusura vera × cambio EUR/USD di oggi
(per i titoli in euro); le obbligazioni hanno il prezzo per 100 di nominale (quantità = nominale / 100) e si leggono da
Borsa Italiana (MOT / EuroTLX), perché TradingView non le quota. Il costo dei titoli in euro è in dollari al cambio del
giorno d'acquisto (campo `fx_buy` della posizione).

TradingView NON si usa per i valori: converte le azioni in euro a un cambio suo (vicino a quello d'acquisto) e le
obbligazioni in euro senza cambio. Da TradingView vengono quantità, prezzi medi, liquidità, profitto realizzato,
dividendi e le percentuali di rendimento, che la fotografia corregge della differenza tra il valore a mercato e
quello di TradingView.

Il debito in dollari di TradingView: TradingView non registra che gli euro si cambiano in dollari a ogni acquisto. Per lui
i titoli americani sono pagati con dollari che non ci sono, e il saldo in dollari negativo si rivaluta ogni giorno: quando
il dollaro sale cancella il guadagno sul cambio, quando scende lo gonfia. In banca quel debito non esiste (verificato con
Matteo il 31/12/2026 su due titoli). correggi_debito() toglie l'effetto da storico, rendimenti e periodi: perciò questi
NON coincidono con TradingView, ed è voluto. I dati di TradingView restano nei campi `tv` e `tv_pl` di ogni punto.

Il task serale dal PC scrive i dati TradingView e lancia `snapshot` con le chiusure del giorno. Quando il PC non c'è,
il workflow portfolio-online lancia `auto`, che prende da sé i prezzi e rivaluta il portafoglio.

Uso:
  python scripts/portfolio_online.py symbols
      → stampa la lista JSON dei simboli da chiedere al connettore
  python scripts/portfolio_online.py snapshot PREZZI.json
      → dopo un aggiornamento da TradingView: valuta a mercato e salva la fotografia di riferimento
  python scripts/portfolio_online.py storico SERIE.json
      → dopo `snapshot`: rifà tutti i giorni prima della fotografia dalla serie in euro del grafico di TradingView
        (lista [data, valore €, profitto €, rendimento %]), in dollari al cambio di ogni giorno
  python scripts/portfolio_online.py online PREZZI.json
      → stima i valori di oggi e aggiorna summary, periods, positions, history
  python scripts/portfolio_online.py auto
      → come online, ma prende da sé i prezzi dallo screener pubblico di TradingView (senza connettore né quota);
        non fa nulla se la seduta di oggi ha già la fotografia TradingView. Lo usa il workflow portfolio-online.

PREZZI.json è il campo `data` restituito dal connettore (le obbligazioni aggiunte a mano, prezzo per 100):
  {"NASDAQ:NFLX": {"close": 63.41, "currency": "USD"}, ..., "OTCB:IT0005480980": {"close": 62.97, "currency": "EUR"},
   "FX_IDC:EURUSD": {...}}
"""

import copy
import json
import re
import os
import sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calendario import seduta_precedente  # noqa: E402

FILE = 'portfolio.json'
FX = 'FX_IDC:EURUSD'
MESI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic']


def today():
    """Giorno della seduta a cui si riferiscono i dati: di solito oggi (ora di Roma). Se lo script gira di notte o
    all'alba (per esempio il task delle 22:00 partito in ritardo perché il PC era spento) i prezzi sono ancora quelli
    dell'ultima chiusura: vale la seduta precedente, saltando sabato e domenica."""
    ora = datetime.now(ZoneInfo('Europe/Rome'))
    g = ora.date()
    if ora.hour < 9:
        g -= timedelta(days=1)
    # salta sabato, domenica e i giorni in cui sono chiuse sia New York sia Milano (Natale, Capodanno)
    return seduta_precedente(g)


def sym(p):
    return f"{p['exchange']}:{p['ticker']}"


def asset_class(p):
    """Tipologia come in TradingView: Azioni, Obbligazioni, ETF/Dr, Fund."""
    return p.get('class') or ('Obbligazioni' if p['type'] == 'bond' else 'Azioni')


def valore_usd(p, close, fx):
    """Valore a mercato in dollari: quantità × prezzo, al cambio di oggi per i titoli in euro. Per le obbligazioni il
    prezzo è per 100 di nominale e la quantità è il nominale diviso 100."""
    return p['qty'] * close * (fx if p.get('curr') == 'EUR' else 1)


def costo_usd(p, fx_ripiego):
    """Costo in dollari: prezzo medio × quantità, per i titoli in euro al cambio del giorno d'acquisto (fx_buy)."""
    base = p['qty'] * p['avg_price']
    if p.get('curr') != 'EUR':
        return base
    if not p.get('fx_buy'):
        print(f"Attenzione: {p['ticker']} senza fx_buy, costo al cambio di oggi")
    return base * (p.get('fx_buy') or fx_ripiego)


def concatena(pct, var):
    """Rendimento % concatenato con una variazione relativa del valore."""
    return round(((1 + pct / 100) * (1 + var) - 1) * 100, 2)


def allocazione(d, valori, totale):
    """Allocazione per tipologia (campo `class`, come in TradingView): lista [{label, value_usd, pct}]."""
    if isinstance(d.get('allocation'), dict):
        d['allocation'] = [{'label': k, **v} for k, v in d['allocation'].items()]
    for a in d.get('allocation', []):
        val = sum(valori[p['ticker']] for p in d['positions'] if asset_class(p) == a['label'])
        a['value_usd'] = round(val, 2)
        a['pct'] = round(val / totale * 100, 2) if totale else 0


def load():
    with open(FILE, encoding='utf-8') as f:
        return json.load(f)


def save(d):
    # `history` ha un punto per ogni seduta: lo si scrive compatto, una riga per punto
    hist = d.get('history') or []
    text = json.dumps({**d, 'history': '@@HISTORY@@'}, ensure_ascii=False, indent=2)
    rows = ',\n'.join('    ' + json.dumps(h, ensure_ascii=False) for h in hist)
    text = text.replace('"@@HISTORY@@"', '[\n' + rows + '\n  ]' if hist else '[]')
    with open(FILE, 'w', encoding='utf-8') as f:
        f.write(text + '\n')


def load_prices(path):
    with open(path, encoding='utf-8') as f:
        prices = json.load(f)
    if 'data' in prices and isinstance(prices['data'], dict):
        prices = prices['data']
    if FX not in prices:
        sys.exit(f'Manca {FX} nei prezzi')
    return prices


def add_history(d, value, source, fx):
    """Punto di oggi: valore in USD, rendimento totale % e profitto totale in USD, più il cambio EUR/USD usato (fx).
    Il portafoglio TradingView è in euro (dal 30/12/2026): lo storico è la serie in euro di TradingView, salvata in
    dollari al cambio di ogni giorno. Il rendimento salvato è quello di chi guarda in dollari:
    (1 + perf) = (1 + rendimento in euro) × fx / fx_base, con fx_base = perf_base.eurusd (cambio del primo punto).
    Il sito, in euro, divide per il cambio di ogni punto e ritrova esattamente il rendimento in euro.
    Rendimento e profitto sono quelli di "Tutti i tempi" (periods.ALL), come la serie del grafico di TradingView."""
    day = today().isoformat()
    h = d.setdefault('history', [])
    s = d.get('summary', {})
    tutto = (d.get('periods') or {}).get('ALL') or {}
    pct = tutto.get('pl_pct', s.get('total_pl_pct'))
    pl = tutto.get('pl_usd', s.get('total_pl_usd'))
    base = (d.get('perf_base') or {}).get('eurusd')
    point = {'date': day, 'value': round(value, 2)}
    if pct is not None:
        point['perf'] = round(((1 + pct / 100) * fx / base - 1) * 100, 3) if base else pct
    if pl is not None:
        point['pl'] = round(pl, 2)
    point['fx'] = round(fx, 5)
    point['source'] = source
    if h and h[-1].get('date') == day:
        h[-1] = point
    else:
        h.append(point)


def cambi_giorno(d):
    """Cambio EUR/USD di chiusura di un giorno: quello salvato nello storico, altrimenti benchmarks.json (come fxAl())."""
    with open(os.path.join(os.path.dirname(FILE), 'benchmarks.json'), encoding='utf-8') as f:
        c = json.load(f)['cambi']['eurusd']
    noti = {h['date']: h['fx'] for h in d.get('history', []) if h.get('fx')}
    ultimo = (d.get('snapshot') or {}).get('eurusd') or c['c'][-1]
    return lambda g: noti.get(g) or next((v for x, v in zip(c['d'], c['c']) if x > g), ultimo)


def correggi_debito(d):
    """Toglie dallo storico la rivalutazione del saldo in dollari di TradingView (vedi in testa al file). Riparte sempre
    dai dati grezzi (`tv` rendimento % in euro, `tv_pl` profitto in euro), quindi si può rilanciare senza effetti."""
    al, base = cambi_giorno(d), (d.get('perf_base') or {}).get('eurusd')
    H = d.get('history') or []
    if not base or not H:
        return
    valute = {p['ticker']: p.get('curr') for p in d['positions']}
    valute.update({t: b.get('curr') for t, b in d.get('bond_terms', {}).items() if isinstance(b, dict) and b.get('curr')})
    mov = []                                                  # movimenti del saldo in dollari: [data, importo in dollari]
    for o in d.get('operazioni', []):
        if (o.get('curr') or valute.get(o['ticker']) or ('USD' if o['ticker'].startswith('US') else 'EUR')) == 'USD':
            mov.append((o['date'], o['qty'] * o['price'] * (1 if o['side'] == 'sell' else -1) - (o.get('comm') or 0)))
    mov += [(x['date'], x['amount']) for x in d.get('dividends', []) if x.get('curr') == 'USD']
    mov.sort()
    i, usd, eur, indice, prima = 0, 0.0, 0.0, 1.0, None
    for h in H:
        fx = h.get('fx') or al(h['date'])
        while i < len(mov) and mov[i][0] <= h['date']:
            usd += mov[i][1]
            eur += mov[i][1] / al(mov[i][0])
            i += 1
        if 'tv' not in h:
            if h.get('source') != 'tradingview' or h.get('perf') is None:
                continue                                      # stima serale: parte già da una fotografia corretta
            h['tv'] = round(((1 + h['perf'] / 100) * base / fx - 1) * 100, 4)
            h['tv_pl'] = round((h.get('pl') or 0) / fx, 2)
        corr = eur - usd / fx                                 # quanto manca al profitto, in euro, per quel debito
        if prima:
            v = prima['value'] / prima['fx']
            indice *= (1 + h['tv'] / 100) / (1 + prima['tv'] / 100) + ((corr - prima['corr']) / v if v > 0 else 0)
        else:
            indice = 1 + h['tv'] / 100
        h['perf'] = round((indice * fx / base - 1) * 100, 3)
        h['pl'] = round((h['tv_pl'] + corr) * fx, 2)
        prima = {'value': h['value'], 'fx': fx, 'tv': h['tv'], 'corr': corr}

    # profitto totale e periodi della fotografia, dallo storico corretto
    snap, u = d.get('snapshot') or {}, H[-1]
    if u.get('source') != 'tradingview' or u['date'] != snap.get('date'):
        return
    ind = lambda h: (1 + h['perf'] / 100) * base / (h.get('fx') or al(h['date']))
    fine = datetime.strptime(u['date'], '%Y-%m-%d')

    def mesi_fa(n):
        m = fine.year * 12 + fine.month - 1 - n
        for g in range(fine.day, 27, -1):
            try:
                return datetime(m // 12, m % 12 + 1, g).strftime('%Y-%m-%d')
            except ValueError:
                pass
        return datetime(m // 12, m % 12 + 1, min(fine.day, 28)).strftime('%Y-%m-%d')
    inizi = {'1M': mesi_fa(1), '3M': mesi_fa(3), '6M': mesi_fa(6), '1Y': mesi_fa(12), 'YTD': f'{fine.year - 1}-12-31', 'ALL': H[0]['date']}
    fx = u.get('fx') or al(u['date'])
    for k, g in inizi.items():
        rif = next((h for h in reversed(H) if h['date'] <= g), H[0])
        per = {'pl_usd': round(u['pl'] - rif['pl'] / (rif.get('fx') or al(rif['date'])) * fx, 2), 'pl_pct': round((ind(u) / ind(rif) - 1) * 100, 2)}
        for dove in (d.setdefault('periods', {}), snap.setdefault('periods', {})):
            dove[k] = dict(per)
    for dove in (d['summary'], snap['summary']):
        dove['total_pl_usd'], dove['total_pl_pct'] = d['periods']['ALL']['pl_usd'], d['periods']['ALL']['pl_pct']


def cmd_symbols():
    d = load()
    print(json.dumps([sym(p) for p in d['positions']] + [FX]))


def cmd_snapshot(path):
    """Dopo un aggiornamento da TradingView: valuta il portafoglio a mercato con le chiusure del giorno e salva la
    fotografia di riferimento. I dati TradingView grezzi restano in snapshot.tradingview."""
    d = load()
    prices = load_prices(path)
    missing = [sym(p) for p in d['positions'] if sym(p) not in prices]
    if missing:
        sys.exit(f'Prezzi mancanti: {missing}')
    vecchia = d.get('snapshot') or {}
    # se summary è ancora quello già convertito dall'ultima fotografia (fotografia rifatta senza rileggere TradingView),
    # i dati TradingView grezzi sono quelli salvati allora
    if vecchia.get('tradingview') and vecchia.get('summary') == d['summary']:
        s_tv = dict(vecchia['tradingview']['summary'])
        per_tv = copy.deepcopy(vecchia['tradingview']['periods'])
    else:
        s_tv = dict(d['summary'])
        per_tv = copy.deepcopy(d.get('periods', {}))
    fx = prices[FX]['close']
    valori = {p['ticker']: valore_usd(p, prices[sym(p)]['close'], fx) for p in d['positions']}
    costi = {p['ticker']: costo_usd(p, fx) for p in d['positions']}
    titoli = sum(valori.values())
    totale = titoli + (s_tv.get('cash_usd') or 0)
    scarto = totale - s_tv['total_value_usd']          # valore a mercato − valore TradingView
    var = scarto / s_tv['total_value_usd'] if s_tv['total_value_usd'] else 0
    costo_tot = sum(costi.values())

    s = dict(s_tv)
    s['total_value_usd'] = round(totale, 2)
    s['unrealized_pl_usd'] = round(titoli - costo_tot, 2)
    s['unrealized_pl_pct'] = round((titoli - costo_tot) / costo_tot * 100, 2) if costo_tot else 0
    # profitto totale = valore − capitale versato: si sposta quanto il valore
    s['total_pl_usd'] = round(s_tv['total_pl_usd'] + scarto, 2)
    s['total_pl_pct'] = concatena(s_tv['total_pl_pct'], var)
    d['summary'] = s
    periodi = copy.deepcopy(per_tv)
    for v in periodi.values():
        if 'pl_usd' in v:
            v['pl_usd'] = round(v['pl_usd'] + scarto, 2)
        if 'pl_pct' in v:
            v['pl_pct'] = concatena(v['pl_pct'], var)
    d['periods'] = periodi
    for p in d['positions']:
        p['alloc_pct'] = round(valori[p['ticker']] / titoli * 100, 2)        # sul valore dei titoli, come TradingView
        p['unrealized_pl'] = round(valori[p['ticker']] - costi[p['ticker']], 2)
    d['positions'].sort(key=lambda p: -p['alloc_pct'])
    allocazione(d, valori, titoli)

    d['snapshot'] = {
        'date': today().isoformat(),
        'eurusd': fx,
        'summary': dict(s),
        'periods': copy.deepcopy(periodi),
        'unrealized_base': costo_tot,                   # base dei rendimenti %: costo dei titoli in dollari
        'tradingview': {'summary': s_tv, 'periods': per_tv},
        'positions': {
            p['ticker']: {
                'price': prices[sym(p)]['close'],
                'value_usd': round(valori[p['ticker']], 2),
                'unrealized_pl': p['unrealized_pl'],
                'qty': p['qty'],
            } for p in d['positions']
        },
    }
    d['source'] = 'tradingview'
    add_history(d, totale, 'tradingview', fx)
    correggi_debito(d)
    save(d)
    print(json.dumps({'snapshot': f"{len(d['positions'])} posizioni, EURUSD {fx}",
                      'valore_mercato': round(totale, 2), 'valore_tradingview': s_tv['total_value_usd'],
                      'scarto': round(scarto, 2),
                      'nota': 'rendimenti e storico senza il debito in dollari di TradingView: non coincidono con TradingView, ed è voluto'}))


def cmd_online(path):
    """Stima di oggi a mercato, partendo dalla fotografia: valore di ogni posizione ai prezzi e al cambio di adesso."""
    d = load()
    snap = d.get('snapshot')
    if not snap:
        sys.exit('Nessuno snapshot TradingView: serve prima un aggiornamento dal PC')
    prices = load_prices(path)
    fx_now = prices[FX]['close']

    missing = [sym(p) for p in d['positions'] if sym(p) not in prices]
    if missing:
        sys.exit(f'Prezzi mancanti, nessuna modifica: {missing}')

    valori, costo_tot, delta = {}, 0.0, 0.0
    for p in d['positions']:
        v = valore_usd(p, prices[sym(p)]['close'], fx_now)
        c = costo_usd(p, snap['eurusd'])
        p['unrealized_pl'] = round(v - c, 2)
        valori[p['ticker']] = v
        costo_tot += c
        ref = snap['positions'].get(p['ticker'])
        # variazione dalla fotografia; una posizione nuova o con quantità cambiata conta per tutto il suo valore
        delta += v - (ref['value_usd'] if ref and ref['qty'] == p['qty'] else 0)
    titoli = sum(valori.values())

    s0 = snap['summary']
    total = s0['total_value_usd'] + delta

    for p in d['positions']:
        p['alloc_pct'] = round(valori[p['ticker']] / titoli * 100, 2)      # sul valore dei titoli, come TradingView
    d['positions'].sort(key=lambda p: -p['alloc_pct'])

    s = d['summary']
    s['total_value_usd'] = round(total, 2)
    s['unrealized_pl_usd'] = round(titoli - costo_tot, 2)
    s['unrealized_pl_pct'] = round((titoli - costo_tot) / costo_tot * 100, 2) if costo_tot else 0
    s['total_pl_usd'] = round(s0['total_pl_usd'] + delta, 2)
    # Rendimento totale %: quello della fotografia (in euro, come TradingView), concatenato con la variazione in euro
    # da allora (valore di adesso al cambio di adesso, valore della fotografia al cambio della fotografia).
    var = (total / fx_now) / (s0['total_value_usd'] / snap['eurusd']) - 1 if s0['total_value_usd'] else 0
    s['total_pl_pct'] = concatena(s0['total_pl_pct'], var)
    # realized_pl, dividends, cash, annualized_return restano quelli dell'ultimo dato TradingView

    # periodi: valore della fotografia + variazione da allora (stima)
    for k, v in snap.get('periods', {}).items():
        per = d.setdefault('periods', {}).setdefault(k, {})
        if 'pl_usd' in v:
            per['pl_usd'] = round(v['pl_usd'] + delta, 2)
        if 'pl_pct' in v:
            per['pl_pct'] = concatena(v['pl_pct'], var)

    allocazione(d, valori, titoli)

    t = today()
    d['updated'] = f"{t.day:02d} {MESI[t.month - 1]} {t.year}"
    d['source'] = 'online'
    add_history(d, total, 'online', fx_now)
    save(d)
    # il registro dei workflow è pubblico: niente importi
    print(f"Stima aggiornata, fotografia del {snap['date']}")


URL_BORSA = 'https://www.borsaitaliana.it/borsa/obbligazioni/{}/scheda/{}.html?lang=it'
RE_ULTIMO = re.compile(r'-formatPrice">\s*<strong>([\d.,]+)</strong>')
RE_RIFERIMENTO = re.compile(r'Prezzo di riferimento</strong>\s*</span>\s*</td>\s*<td>\s*<span class="t-text -right">([\d.,]+)<')


def prezzo_borsa_italiana(isin):
    """Prezzo di un'obbligazione (per 100 di nominale) dalla sua scheda su Borsa Italiana: ultimo contratto, oppure,
    se oggi non ci sono stati scambi, il prezzo di riferimento. I titoli italiani sono sul MOT, gli altri su EuroTLX."""
    import urllib.request
    mercati = ['mot/btp', 'eurotlx', 'mot/obbligazioni-euro'] if isin.startswith('IT') else ['eurotlx', 'mot/obbligazioni-euro', 'mot/btp']
    for m in mercati:
        try:
            rq = urllib.request.Request(URL_BORSA.format(m, isin), headers={'User-Agent': 'Mozilla/5.0'})
            h = urllib.request.urlopen(rq, timeout=25).read().decode('utf-8', 'replace')
        except Exception:                                   # noqa: BLE001
            continue
        if isin not in h or 'summary-value' not in h:
            continue
        x = RE_ULTIMO.search(h) or RE_RIFERIMENTO.search(h)
        if x:
            return float(x.group(1).replace('.', '').replace(',', '.'))
    return None


def prezzi_scanner(simboli):
    """Chiusure e valute dallo screener pubblico di TradingView; per i simboli che la ricerca globale non restituisce
    (spesso le obbligazioni) prova la scheda del singolo simbolo."""
    import urllib.parse
    import urllib.request
    ua = {'User-Agent': 'Mozilla/5.0', 'Content-Type': 'text/plain'}
    corpo = json.dumps({'symbols': {'tickers': simboli}, 'columns': ['close', 'currency']}).encode()
    rq = urllib.request.Request('https://scanner.tradingview.com/global/scan', data=corpo, headers=ua)
    out = {}
    for x in json.loads(urllib.request.urlopen(rq, timeout=40).read().decode()).get('data', []):
        if x.get('d') and x['d'][0]:
            out[x['s']] = {'close': x['d'][0], 'currency': x['d'][1]}
    for s in simboli:
        if s in out:
            continue
        try:
            u = 'https://scanner.tradingview.com/symbol?' + urllib.parse.urlencode({'symbol': s, 'fields': 'close,currency'})
            j = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=20).read().decode())
            if j.get('close'):
                out[s] = {'close': j['close'], 'currency': j.get('currency')}
        except Exception:                                   # noqa: BLE001
            pass
    return out


def cmd_storico(path):
    """Storico dalla serie in euro del grafico di TradingView (dopo `snapshot`, che scrive il punto di oggi).
    Il file è una lista [data, valore €, profitto totale €, rendimento %] per ogni seduta, letta dalla pagina del
    portafoglio. Sostituisce tutti i punti prima della fotografia: ogni giorno in dollari al cambio di quel giorno
    (benchmarks.json → cambi.eurusd, lo stesso del sito), con il cambio salvato nel punto. Così lo storico segue
    sempre TradingView, anche quando vi si aggiungono o correggono operazioni passate. Poi si toglie l'effetto del
    debito in dollari (correggi_debito)."""
    d = load()
    snap = d['snapshot']
    sd, fx_s = snap['date'], snap['eurusd']
    with open(path, encoding='utf-8') as f:
        righe = [r for r in json.load(f) if r[1] > 0]
    if len(righe) < 2:
        sys.exit('Serie TradingView vuota: nessuna modifica')
    with open(os.path.join(os.path.dirname(FILE), 'benchmarks.json'), encoding='utf-8') as f:
        cambi = json.load(f)['cambi']['eurusd']

    def fx_al(g):                         # come fxAl() del sito: la riga del giorno dopo è la chiusura del giorno
        if g == sd or g >= cambi['d'][-1]:
            return fx_s
        return next(c for x, c in zip(cambi['d'], cambi['c']) if x > g)

    base = d.get('perf_base') or {}
    if base.get('date') != righe[0][0]:
        base = {'date': righe[0][0], 'eurusd': fx_al(righe[0][0])}
        d['perf_base'] = base
    oggi = [h for h in d.get('history', []) if h['date'] >= sd]
    storia = []
    for g, v, pl, pct in righe:
        if g >= sd:
            continue
        fx = fx_al(g)
        storia.append({'date': g, 'value': round(v * fx, 2), 'perf': round(((1 + pct / 100) * fx / base['eurusd'] - 1) * 100, 3),
                       'pl': round(pl * fx, 2), 'fx': fx, 'source': 'tradingview'})
    d['history'] = storia + oggi
    correggi_debito(d)
    save(d)
    print(f'Storico dalla serie TradingView: {len(storia)} sedute dal {storia[0]["date"]}')


def cmd_auto():
    """Stima serale automatica (workflow portfolio-online, senza PC e senza connettore)."""
    import os
    import tempfile
    d = load()
    h = d.get('history') or []
    if h and h[-1].get('date') == today().isoformat() and h[-1].get('source') == 'tradingview':
        print('La seduta di oggi ha già la fotografia TradingView: nessuna stima.')
        return
    snap = d.get('snapshot')
    if not snap:
        sys.exit('Nessuno snapshot TradingView: serve prima un aggiornamento dal PC')
    simboli = [sym(p) for p in d['positions']] + [FX]
    prezzi = prezzi_scanner(simboli)
    if FX not in prezzi:
        sys.exit('Cambio EUR/USD non disponibile: nessuna modifica')
    # obbligazioni: da Borsa Italiana (TradingView non le quota)
    for p in d['positions']:
        if p.get('type') == 'bond':
            pr = prezzo_borsa_italiana(p['ticker'])
            if pr:
                prezzi[sym(p)] = {'close': pr, 'currency': p.get('curr')}
                print(f'{sym(p)}: {pr} da Borsa Italiana')
    # un prezzo che manca ancora (obbligazione poco scambiata) resta quello della fotografia
    for p in d['positions']:
        ref = snap['positions'].get(p['ticker'])
        if sym(p) not in prezzi and ref and ref.get('price'):
            prezzi[sym(p)] = {'close': ref['price'], 'currency': p.get('curr')}
            print(f'{sym(p)}: prezzo della fotografia')
    mancano = [s for s in simboli if s not in prezzi]
    if mancano:
        sys.exit(f'Prezzi mancanti, nessuna modifica: {mancano}')
    # controllo di sicurezza: oltre il 15% dall'ultimo punto precedente è quasi certamente un errore nei prezzi
    prima = next((x['value'] for x in reversed(h) if x.get('date') < today().isoformat()), None)
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as t:
        json.dump(prezzi, t)
    originale = json.dumps(d)
    cmd_online(t.name)
    os.unlink(t.name)
    nuovo = load()['summary']['total_value_usd']
    if prima and abs(nuovo / prima - 1) > 0.15:
        save(json.loads(originale))
        sys.exit('Valore stimato troppo lontano da quello precedente: nessuna modifica')


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] not in ('symbols', 'snapshot', 'online', 'auto', 'storico'):
        sys.exit(__doc__)
    if sys.argv[1] == 'symbols':
        cmd_symbols()
    elif sys.argv[1] == 'auto':
        cmd_auto()
    elif len(sys.argv) < 3:
        sys.exit('Serve il file dei prezzi')
    elif sys.argv[1] == 'snapshot':
        cmd_snapshot(sys.argv[2])
    elif sys.argv[1] == 'storico':
        cmd_storico(sys.argv[2])
    else:
        cmd_online(sys.argv[2])
