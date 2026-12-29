"""fetch_etf.py — costo, primi dieci titoli e settori degli ETF e fondi dei piani di accumulo (pac.json) → etf.json
Dati pubblici di Yahoo Finance, una volta alla settimana. Se uno strumento non risponde resta il dato precedente."""
import json
from datetime import datetime, timezone

import yfinance as yf

try:
    E = json.load(open('etf.json', encoding='utf-8'))
except Exception:  # noqa: BLE001
    E = {'fondi': {}}
for piano in json.load(open('piani.json', encoding='utf-8'))['stato']['piani']:
    for s in piano['strumenti']:
        try:
            d = yf.Ticker(s['simbolo']).funds_data
            ter = None
            try:
                v = float(d.fund_operations.iloc[:, 0]['Annual Report Expense Ratio'])
                ter = round(v * 100, 2) if 0 < v < 0.1 else None
            except Exception:  # noqa: BLE001
                pass
            titoli = [[k, str(r['Name']), round(float(r['Holding Percent']) * 100, 2)] for k, r in d.top_holdings.iterrows()]
            settori = {k: round(v * 100, 1) for k, v in (d.sector_weightings or {}).items() if v > 0.0005}
            if titoli:
                E['fondi'][s['isin']] = {'ter': ter, 'titoli': titoli, 'settori': settori, 'data': datetime.now(timezone.utc).date().isoformat()}
                print(s['ticker'], ter, len(titoli))
        except Exception as e:  # noqa: BLE001
            print(f"::warning::{s['ticker']}: {e!r}")
E['aggiornato'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
json.dump(E, open('etf.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
