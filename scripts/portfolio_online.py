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

Il task serale dal PC scrive i dati TradingView e lancia `snapshot` con le chiusure del giorno. Quando il PC non c'è,
il workflow portfolio-online lancia `auto`, che prende da sé i prezzi e rivaluta il portafoglio.

Uso:
  python scripts/portfolio_online.py symbols
      → stampa la lista JSON dei simboli da chiedere al connettore
  python scripts/portfolio_online.py snapshot PREZZI.json
      → dopo un aggiornamento da TradingView: valuta a mercato e salva la fotografia di riferimento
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


def add_history(d, value, source):
    """Punto di oggi: valore, rendimento totale % (al netto dei versamenti, come lo calcola TradingView)
    e profitto totale in USD. Il grafico del sito usa `perf` per il rendimento e `value` per il valore."""
    day = today().isoformat()
    h = d.setdefault('history', [])
    s = d.get('summary', {})
    point = {'date': day, 'value': round(value, 2)}
    if s.get('total_pl_pct') is not None:
        point['perf'] = s['total_pl_pct']
    if s.get('total_pl_usd') is not None:
        point['pl'] = s['total_pl_usd']
    point['source'] = source
    if h and h[-1].get('date') == day:
        h[-1] = point
    else:
        h.append(point)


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
    add_history(d, totale, 'tradingview')
    save(d)
    print(json.dumps({'snapshot': f"{len(d['positions'])} posizioni, EURUSD {fx}",
                      'valore_mercato': round(totale, 2), 'valore_tradingview': s_tv['total_value_usd'],
                      'scarto': round(scarto, 2)}))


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
    # Rendimento totale %: quello della fotografia, concatenato con la variazione da allora.
    var = delta / s0['total_value_usd'] if s0['total_value_usd'] else 0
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
    add_history(d, total, 'online')
    save(d)
    print(json.dumps({'total_value_usd': s['total_value_usd'],
                      'delta_since_snapshot': round(delta, 2),
                      'snapshot_date': snap['date']}))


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
        sys.exit(f'Valore stimato {nuovo} troppo lontano da {prima}: nessuna modifica')


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] not in ('symbols', 'snapshot', 'online', 'auto'):
        sys.exit(__doc__)
    if sys.argv[1] == 'symbols':
        cmd_symbols()
    elif sys.argv[1] == 'auto':
        cmd_auto()
    elif len(sys.argv) < 3:
        sys.exit('Serve il file dei prezzi')
    elif sys.argv[1] == 'snapshot':
        cmd_snapshot(sys.argv[2])
    else:
        cmd_online(sys.argv[2])
