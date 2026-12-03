#!/usr/bin/env python3
"""
portfolio_online.py — modalità "online" per portfolio.json, quando il PC è spento.

Il task serale legge portfolio.json da TradingView via browser sul PC (fonte
"tradingview"). Quando il PC non è disponibile, questo script stima il valore
del portafoglio partendo dall'ultima fotografia TradingView (`snapshot`) e dai
prezzi di mercato correnti (connettore TradingView, mcp-tv-get-symbol-data-batch).

Ogni posizione viene rivalutata in proporzione al movimento del suo prezzo
(e del cambio EUR/USD per le obbligazioni in euro; le azioni in euro hanno il
cambio fissato all'acquisto) rispetto alla fotografia, così i
valori restano allineati con quelli di TradingView invece di saltare.

Uso:
  python scripts/portfolio_online.py symbols
      → stampa la lista JSON dei simboli da chiedere al connettore
  python scripts/portfolio_online.py snapshot PREZZI.json
      → dopo un aggiornamento da TradingView: salva la fotografia di riferimento
  python scripts/portfolio_online.py online PREZZI.json
      → stima i valori di oggi e aggiorna summary, periods, positions, history
  python scripts/portfolio_online.py auto
      → come online, ma prende da sé i prezzi dallo screener pubblico di TradingView (senza connettore né quota);
        non fa nulla se la seduta di oggi ha già la fotografia TradingView. Lo usa il workflow portfolio-online.

PREZZI.json è il campo `data` restituito dal connettore:
  {"NASDAQ:NFLX": {"close": 63.41, "currency": "USD"}, ..., "FX_IDC:EURUSD": {...}}
"""

import json
import sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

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
    while g.weekday() >= 5:
        g -= timedelta(days=1)
    return g


def sym(p):
    return f"{p['exchange']}:{p['ticker']}"


def asset_class(p):
    """Tipologia come in TradingView: Azioni, Obbligazioni, ETF/Dr, Fund."""
    return p.get('class') or ('Obbligazioni' if p['type'] == 'bond' else 'Azioni')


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
    """Fotografia di riferimento: valori TradingView + prezzi di mercato dello stesso momento."""
    d = load()
    prices = load_prices(path)
    total = d['summary']['total_value_usd']
    missing = [sym(p) for p in d['positions'] if sym(p) not in prices]
    if missing:
        sys.exit(f'Prezzi mancanti: {missing}')
    s = d['summary']
    # le percentuali delle Partecipazioni di TradingView sono sul valore dei titoli, liquidità esclusa
    titoli = total - (s.get('cash_usd') or 0)
    d['snapshot'] = {
        'date': today().isoformat(),
        'eurusd': prices[FX]['close'],
        'summary': dict(s),
        'periods': json.loads(json.dumps(d.get('periods', {}))),
        # base dei rendimenti %, ricavata dai valori TradingView
        'unrealized_base': s['unrealized_pl_usd'] / (s['unrealized_pl_pct'] / 100) if s['unrealized_pl_pct'] else None,
        'positions': {
            p['ticker']: {
                'price': prices[sym(p)]['close'],
                'value_usd': round(p['alloc_pct'] / 100 * titoli, 2),
                'unrealized_pl': p['unrealized_pl'],
                'qty': p['qty'],
            } for p in d['positions']
        },
    }
    d['source'] = 'tradingview'
    add_history(d, total, 'tradingview')
    save(d)
    print(f"Snapshot salvato: {len(d['positions'])} posizioni, EURUSD {prices[FX]['close']}")


def cmd_online(path):
    d = load()
    snap = d.get('snapshot')
    if not snap:
        sys.exit('Nessuno snapshot TradingView: serve prima un aggiornamento dal PC')
    prices = load_prices(path)
    fx_now, fx_ref = prices[FX]['close'], snap['eurusd']

    missing = [sym(p) for p in d['positions'] if sym(p) not in prices]
    if missing:
        sys.exit(f'Prezzi mancanti, nessuna modifica: {missing}')

    total_pos = 0.0
    for p in d['positions']:
        q = prices[sym(p)]
        eur = q.get('currency') == 'EUR'
        ref = snap['positions'].get(p['ticker'])
        if ref and ref['qty'] == p['qty'] and ref['price']:
            # rivaluta in proporzione al prezzo; il cambio conta solo per le obbligazioni in EUR,
            # perché le azioni in EUR sono valutate al cambio fissato all'acquisto
            ratio = q['close'] / ref['price'] * ((fx_now / fx_ref) if eur and p.get('type') == 'bond' else 1)
            value = ref['value_usd'] * ratio
            p['unrealized_pl'] = round(ref['unrealized_pl'] + value - ref['value_usd'], 2)
        else:
            # posizione nuova o quantità cambiata dopo lo snapshot
            fx = fx_now if eur else 1
            value = p['qty'] * q['close'] * fx
            p['unrealized_pl'] = round(value - p['qty'] * p['avg_price'] * fx, 2)
        p['_value'] = value
        total_pos += value

    s0 = snap['summary']
    cash = d['summary']['cash_usd']
    # variazione dalla fotografia: somma delle variazioni delle posizioni (per quelle nuove, il loro valore). Così il
    # totale resta quello di TradingView più i movimenti, anche se i valori delle singole posizioni non tornano al centesimo
    delta = sum(p['_value'] - (snap['positions'][p['ticker']]['value_usd'] if p['ticker'] in snap['positions']
                               and snap['positions'][p['ticker']]['qty'] == p['qty'] else 0) for p in d['positions'])
    total = s0['total_value_usd'] + delta

    for p in d['positions']:
        p['alloc_pct'] = round(p.pop('_value') / total_pos * 100, 2)      # sul valore dei titoli, come TradingView
    d['positions'].sort(key=lambda p: -p['alloc_pct'])

    s = d['summary']
    s['total_value_usd'] = round(total, 2)
    s['unrealized_pl_usd'] = round(s0['unrealized_pl_usd'] + delta, 2)
    s['total_pl_usd'] = round(s0['total_pl_usd'] + delta, 2)
    if snap.get('unrealized_base'):
        s['unrealized_pl_pct'] = round(s['unrealized_pl_usd'] / snap['unrealized_base'] * 100, 2)
    # Rendimento totale %: quello di TradingView alla fotografia, concatenato con la variazione da allora.
    # (Il rapporto profitto/percentuale non è una base affidabile: vicino allo zero cambia perfino segno.)
    var = delta / s0['total_value_usd'] if s0['total_value_usd'] else 0
    s['total_pl_pct'] = round(((1 + s0['total_pl_pct'] / 100) * (1 + var) - 1) * 100, 2)
    # realized_pl, dividends, cash, annualized_return restano quelli dell'ultimo dato TradingView

    # periodi: valore TradingView dello snapshot + variazione da allora (stima)
    for k, v in snap.get('periods', {}).items():
        per = d.setdefault('periods', {}).setdefault(k, {})
        if 'pl_usd' in v:
            per['pl_usd'] = round(v['pl_usd'] + delta, 2)
        if 'pl_pct' in v:
            per['pl_pct'] = round(((1 + v['pl_pct'] / 100) * (1 + var) - 1) * 100, 2)

    # allocazione per tipologia (campo `class` di ogni posizione, come in TradingView): lista [{label, value_usd, pct}]
    if isinstance(d.get('allocation'), dict):
        d['allocation'] = [{'label': k, **v} for k, v in d['allocation'].items()]
    for a in d.get('allocation', []):
        val = sum(p['alloc_pct'] / 100 * total for p in d['positions'] if asset_class(p) == a['label'])
        a['value_usd'] = round(val, 2)
        a['pct'] = round(val / total * 100, 2)

    t = today()
    d['updated'] = f"{t.day:02d} {MESI[t.month - 1]} {t.year}"
    d['source'] = 'online'
    add_history(d, total, 'online')
    save(d)
    print(json.dumps({'total_value_usd': s['total_value_usd'],
                      'delta_since_snapshot': round(delta, 2),
                      'snapshot_date': snap['date']}))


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
