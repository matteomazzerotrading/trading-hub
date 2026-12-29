"""Controllo del mattino: i dati del sito sono aggiornati all'ultima seduta?

Gira dal martedì al sabato alle 6:30 circa (ora di Roma), quando i calcoli della sera prima dovrebbero aver finito.
Confronta ogni file con la seduta attesa (calendario.py tiene conto delle feste di New York e Milano) e guarda i
workflow falliti nelle ultime 24 ore. Se qualcosa è rimasto indietro scrive il riepilogo e termina con errore, così
GitHub manda la mail "Run failed: Controllo dei dati"; se è impostato il segreto TELEGRAM_MIO_CHAT_ID manda anche un
messaggio privato su Telegram. Se è tutto a posto non manda niente.
"""
import json
import os
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calendario import aperta, seduta_precedente  # noqa: E402

ROMA = ZoneInfo('Europe/Rome')
adesso = datetime.now(ROMA)
# la seduta che i calcoli della sera dovrebbero aver chiuso: ieri o prima (il controllo gira la mattina)
attesa = seduta_precedente(adesso.date() - timedelta(days=1))
attesa_ny = seduta_precedente(adesso.date() - timedelta(days=1), 'nyse')
problemi, ok = [], []


def leggi(f):
    try:
        with open(f, encoding='utf-8') as h:
            return json.load(h)
    except Exception as e:  # noqa: BLE001
        problemi.append(f'{f}: non leggibile ({e})')
        return None


def giorno(s):
    """Data (ora di Roma) da una stringa ISO con o senza ora."""
    if not s:
        return None
    try:
        if len(s) == 10:
            return date.fromisoformat(s)
        return datetime.fromisoformat(s.replace('Z', '+00:00')).astimezone(ROMA).date()
    except ValueError:
        return None


def controlla(nome, d, minima, tolleranza=0):
    """d deve essere almeno minima (meno 'tolleranza' sedute, per le fonti che arrivano con un giorno di ritardo)."""
    soglia = minima
    for _ in range(tolleranza):
        soglia = seduta_precedente(soglia - timedelta(days=1))
    if d is None:
        problemi.append(f'{nome}: data mancante')
    elif d < soglia:
        problemi.append(f'{nome}: fermo al {d.isoformat()} (atteso almeno {soglia.isoformat()})')
    else:
        ok.append(f'{nome}: {d.isoformat()}')


p = leggi('portafoglio.json')
if p:
    controlla('Portafoglio, storico', giorno((p.get('history') or [{}])[-1].get('date')), attesa)
d = leggi('data.json')
if d:
    controlla('Prezzi dei titoli', giorno(d.get('prices_updated')), attesa)
    controlla('Fair value', giorno(d.get('fv_updated')), attesa)
s = leggi('tbo_signals.json')
if s:
    controlla('Segnali TBO, ultima seduta', giorno(s.get('ultima_seduta')), attesa_ny, tolleranza=1)
    controlla('Segnali TBO, calcolo', giorno(s.get('aggiornato')), attesa)
pt = leggi('patterns.json')
if pt:
    controlla('Pattern Scanner', giorno(pt.get('aggiornato')), attesa)
b = leggi('benchmarks.json')
if b:
    controlla('Indici di confronto (S&P 500)', giorno(((b.get('serie') or {}).get('sp500') or {}).get('d', [None])[-1]), attesa_ny, tolleranza=1)
r = leggi('riassunto.json')
if r:
    controlla('Il punto sui mercati', giorno(r.get('aggiornato')), attesa)

# tassi (ogni sera) e composizione degli ETF (ogni sabato)
d = leggi('tassi.json')
if d:
    controlla('Tassi', giorno(d.get('aggiornato')), attesa, 1)
d = leggi('etf.json')
if d:
    controlla('Composizione ETF', giorno(d.get('aggiornato')), adesso.date() - timedelta(days=9))

# workflow falliti nelle ultime 24 ore (escluso questo)
token, repo = os.environ.get('GITHUB_TOKEN'), os.environ.get('GITHUB_REPOSITORY')
if token and repo:
    try:
        req = urllib.request.Request(f'https://api.github.com/repos/{repo}/actions/runs?per_page=100&status=failure',
                                     headers={'Authorization': f'Bearer {token}', 'Accept': 'application/vnd.github+json'})
        with urllib.request.urlopen(req, timeout=20) as h:
            runs = json.load(h).get('workflow_runs', [])
        da = datetime.now(timezone.utc) - timedelta(hours=24)
        for x in runs:
            quando = datetime.fromisoformat(x['created_at'].replace('Z', '+00:00'))
            if quando >= da and x.get('name') != 'Controllo dei dati':
                problemi.append(f"Workflow fallito: {x.get('name')} ({quando.astimezone(ROMA):%d/%m %H:%M}) {x.get('html_url')}")
    except Exception as e:  # noqa: BLE001
        ok.append(f'Elenco dei workflow non leggibile ({e})')

righe = [f'## Controllo dei dati – {adesso:%d/%m/%Y %H:%M}', '',
         f'Seduta attesa: {attesa.isoformat()} (New York: {attesa_ny.isoformat()})', '']
righe += ['### Da controllare'] + [f'- {x}' for x in problemi] + [''] if problemi else ['Tutto aggiornato.', '']
righe += ['### A posto'] + [f'- {x}' for x in ok]
testo = '\n'.join(righe)
print(testo)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as h:
        h.write(testo + '\n')

if problemi:
    tg, chat = os.environ.get('TELEGRAM_BOT_TOKEN'), os.environ.get('TELEGRAM_MIO_CHAT_ID')
    if tg and chat:
        msg = '⚠️ Controllo dei dati del sito\n' + '\n'.join('• ' + x for x in problemi)
        try:
            urllib.request.urlopen(urllib.request.Request(f'https://api.telegram.org/bot{tg}/sendMessage',
                                   data=json.dumps({'chat_id': chat, 'text': msg, 'disable_web_page_preview': True}).encode(),
                                   headers={'Content-Type': 'application/json'}), timeout=20)
        except Exception as e:  # noqa: BLE001
            print('Telegram non raggiungibile:', e)
    sys.exit(1)
