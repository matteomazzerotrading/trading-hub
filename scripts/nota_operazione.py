"""nota_operazione.py — aggiunge o sostituisce la nota di un'operazione in note_operazioni.json (workflow "Nota su un'operazione")."""
import json
import os
import sys

t, d = os.environ['TICKER'].strip().upper(), os.environ.get('DATA', '').strip()
ops = [o for o in json.load(open('portafoglio.json', encoding='utf-8'))['operazioni'] if o['ticker'].upper() == t and (not d or o['date'] == d)]
if not ops:
    sys.exit(f"::error::Nessuna operazione su {t}{' del ' + d if d else ''} nel portafoglio")
o = max(ops, key=lambda x: x['date'])
N = json.load(open('note_operazioni.json', encoding='utf-8'))
k = f"{o['date']}|{o['ticker']}|{o['side']}"
N['note'][k] = {'perche': os.environ.get('PERCHE', '').strip()[:900], 'cambio_idea': os.environ.get('CAMBIO', '').strip()[:900]}
if not any(N['note'][k].values()):
    del N['note'][k]                    # nota vuota = nota cancellata
json.dump(N, open('note_operazioni.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('Nota salvata per', k)
