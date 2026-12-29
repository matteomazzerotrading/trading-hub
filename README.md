# Matteo Mazzero | Trading Hub 📈

Sito personale di **Matteo Mazzero**: il mio portafoglio reale, il fair value di qualsiasi azione (oltre 400 seguite ogni giorno) e le mie analisi dei mercati.

🔗 **Sito:** [matteomazzerotrading.github.io/trading-hub](https://matteomazzerotrading.github.io/trading-hub/)
📺 **Canale YouTube:** [Investire con Matteo Mazzero](https://www.youtube.com/@investireconmatteomazzero)

## Cosa c'è sul sito

* **Editoriale:** l'ultimo video del canale e "Il punto sui mercati", un riassunto automatico delle notizie aggiornato più volte al giorno, con le mie operazioni degli ultimi 14 giorni.
* **Il mio portafoglio:** posizioni reali, allocazione e andamento.
* **Fair value e screener:** per ogni titolo fair value pavimento, banda, fair value di mercato e storico, potenziale ed esito del modello. I valori sono calcolati con il mio indicatore "FAIR VALUE (dati realizzati)" di TradingView; la spiegazione è nel Glossario del sito.
* **Una pagina per titolo:** cartella `titoli/`, pensata per i motori di ricerca.
* **Strumenti:** simulatore di portafoglio, calcolatore PAC e position sizing.
* **Mercati:** notizie, calendario macro, termometro del mercato (VIX) e watchlist.

## Come si aggiorna

| Cosa | Dove | Quando |
|---|---|---|
| Fair value, pagine dei titoli, sitemap | `data.json`, `titoli/`, `sitemap.xml` | Ogni sera dei giorni di borsa (workflow *Compute Fair Value*) |
| Prezzi salvati | `data.json` | Ogni 2 ore nei giorni di borsa (workflow *Update Prices*) |
| Ultimo video | `latest_video.json` | Ogni 6 ore (workflow *Update YouTube*) |
| Il punto sui mercati | `riassunto.json` | Da solo, più volte al giorno nei giorni di Borsa (generato automaticamente dalle notizie disponibili online) |
| Portafoglio | `privato/portfolio.enc.json` (completo, cifrato) → `portafoglio.json` (pubblico: pesi, prezzi e rendimenti, senza importi né quantità) | Ogni sera dei giorni di borsa, con `scripts/portfolio_online.py`; `history` è lo storico giornaliero (valore, rendimento %, profitto) |
| Pattern Scanner | `patterns.json`, `patterns_detail.json` | Ogni sera dei giorni di borsa (workflow *Compute Patterns*) |
| Storico del fair value | `fv_history.json` | Con i fair value: ricalcolo a ogni fine trimestre degli ultimi 6 anni (`scripts/fv_history.mjs`) |
| Rischio del portafoglio | `portfolio_risk.json` | Nel workflow *Compute Patterns*: correlazione tra i titoli (`scripts/compute_risk.mjs`) |
| Fair value degli altri titoli | `fv_ext.json`, `fv_history_ext.json`, `titoli/altri.html` | Con i fair value, per le società degli indici S&P 500, 400 e 600 e le altre società americane ed europee (Milano, Francoforte, Parigi, Amsterdam, Madrid, Londra, Zurigo) con almeno 2 miliardi di capitalizzazione non seguite dal sito; chiave: ticker per le americane, simbolo Yahoo per le europee (es. SAN.PA) (le stesse dei segnali TBO): stesso calcolo, pagina dedicata e storico |
| Segnali TBO sugli altri titoli | `tbo_state_ext.json` | Società americane ed europee non seguite dal sito (le nuove quotazioni entrano con `attesa: 1` e partono quando hanno abbastanza sedute): stato ricostruito ogni settimana per i nuovi ingressi (workflow *TBO Track Record*), poi avanzato ogni sera con le barre degli ultimi due anni (`scripts/fetch_ext_daily.py`) |
| Notifiche Telegram dei segnali TBO | `tbo_notified.json` | Nel workflow *Compute Patterns*: `scripts/notify_telegram.mjs` pubblica i nuovi Compra e chiusure all'80% sul canale; servono i segreti `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` |
| Dividendi | `portafoglio.json` → `dividends` | Dal portafoglio TradingView (scheda Transazioni → Dividendi), aggiornati dal task serale dal PC |
| Cedole delle obbligazioni | `portafoglio.json` → `bond_terms`, `fx_cedole` | Tasso, mesi e giorno di pagamento, nominale e data di acquisto di ogni obbligazione; il sito calcola le cedole incassate e quelle del 2027. `fx_cedole` tiene il cambio EURUSD dei giorni in cui sono state pagate le cedole in euro |
| Diversificazione del portafoglio | `portafoglio.json` → `classificazione` | Paese (sede dell'attività principale) e settore di ogni posizione; il task serale dal PC aggiunge i titoli nuovi |
| Indici di confronto | `benchmarks.json` (`scripts/fetch_benchmarks.py`) | Chiusure giornaliere di S&P 500, FTSE MIB e MSCI World da Yahoo Finance, ogni sera con il calcolo del fair value; il sito conta i giorni in cui il portafoglio fa meglio o peggio di ciascun indice |
| Pattern Scanner sugli altri titoli | `patterns_ext.json`, `patterns_ext/<iniziale>.json` | `scripts/compute_patterns_ext.py` ogni sera dopo i segnali TBO: stessa logica di `compute_patterns.mjs` su 13 anni di chiusure Yahoo dei titoli di `tbo_state_ext.json` |
| Bot Telegram e avvisi personali | `iscrizioni.enc`, `telegram_bot.json`, `avvisi_stato.json` | `scripts/bot_telegram.mjs` (workflow *Bot Telegram*, ogni 15 minuti) risponde a /segui, /smetti, /lista; `scripts/avvisi_telegram.mjs` (ogni sera in compute-patterns) avvisa chi segue un titolo di nuovi segnali TBO e cambi di esito del fair value. Le iscrizioni sono cifrate con una chiave derivata dal token del bot |
| Diario delle operazioni | `portafoglio.json` → `operazioni`, `diario.json` | Acquisti e vendite da TradingView; `scripts/compute_diario.mjs` aggiunge fair value di allora, segnale TBO vicino, ampiezza del mercato e variazione da allora |
| Mappa del mercato | (nessun file) | Treemap nel browser da `data.json` e `fv_ext.json`: settore, capitalizzazione, esito o potenziale del fair value |
| Il modello sotto esame | `verifica_fv.json` (`scripts/compute_verifica.mjs`) | Ogni sera dopo i fair value: per ogni titolo e fine trimestre dal 2020, posizione del prezzo rispetto al fair value pavimento di allora e rendimento nei 12 e 24 mesi successivi, anche in eccesso sulla mediana di tutti i titoli; risultati per fascia, per trimestre, per mercato e per titolo |
| Cosa sconta il prezzo | (nessun file) | DCF inverso a due fasi in `fv_engine.js` (`crescitaImplicita`, `valoreConCrescita`): crescita annua del FCF per azione per 10 anni implicita nel prezzo, confrontata con la crescita storica dei ricavi per azione; scheda interattiva e classifica nel Laboratorio |
| Radar delle convergenze | `tbo_stats.json` → `convergenze` | Nel browser: titoli su cui almeno 3 di 4 strumenti concordano (sotto il fair value, Compra TBO nelle ultime due settimane, pattern favorevole, aspettative sotto la storia); il calcolo settimanale verifica i Compra TBO sotto e sopra il fair value di allora |
| Precedenti e contesto dei segnali TBO | `tbo_titoli.json`, `tbo_signals.json` → `pr`, `amp`, `sc`, `mercato`; `tbo_stats.json` → `contesto` | Ogni sabato `compute_tbo_stats.mjs` calcola per ogni titolo come sono andati i segnali passati (14 anni) e l'esito dei "Compra" per fasce di ampiezza del mercato; ogni sera `compute_tbo.mjs` copia i precedenti in ogni segnale e aggiunge l'ampiezza del mercato (quota di titoli sopra la media delle ultime 200 sedute) e la distanza dal massimo dell'anno |
| Track record TBO | `tbo_stats.json` | Workflow *TBO Track Record*, una volta alla settimana, su un campione largo (S&P 500, 400, 600 e titoli del sito); solo se esiste il segreto `TBO_RULES` |
| Classifica Momentum | `momentum.json` | Workflow *Classifica Momentum* (`scripts/compute_momentum.py`), ogni sabato mattina: chiusure mensili rettificate da Yahoo Finance per i titoli del sito e per le società esaminate dalla TBO; momentum 12-1 tra i titoli sopra la media delle ultime 10 chiusure mensili, in classifica il 20% migliore per regione (USA, Europa). Tiene la data di ingresso di ogni titolo e l'elenco di quelli usciti |
| Segnali della TBO Strategy (Compra, chiusa all'80%) | `tbo_signals.json`, `tbo_state.json` | Nello stesso workflow, solo se esiste il segreto `TBO_RULES` |

Le regole della TBO Strategy **non sono in questo repository**: `scripts/compute_tbo.mjs` contiene solo la contabilità
della posizione (10% del capitale per acquisto, al massimo 12 acquisti, uscita dell'80%) e riceve le regole dal segreto
`TBO_RULES` delle GitHub Actions (Settings → Secrets and variables → Actions), che contiene il modulo JavaScript in base64.
`tbo_state.json` è lo stato della strategia titolo per titolo (acquisti aperti e liquidità), letto da TradingView e poi
fatto avanzare una seduta alla volta: se col tempo si scosta dal grafico va riletto da TradingView.

Sul sito i prezzi usati per i confronti arrivano da TradingView con 15 minuti di ritardo.

## File principali

* `index.html`: la home, con tutta l'interfaccia.
* `scripts/fv_engine.js`: la formula del fair value, usata sia dal sito sia dal calcolo serale.
* `scripts/compute_fv.mjs`: calcola i fair value di tutti i titoli.
* `scripts/build_pages.mjs`: genera le pagine dei singoli titoli e la sitemap.
* `disclaimer.html`, `privacy.html`: note legali e informativa sulla privacy.

I contenuti hanno scopo didattico e non costituiscono consulenza finanziaria.

## App installabile

Il sito è anche una PWA: `manifest.webmanifest` descrive l'app (nome, icone in `icons/`, scorciatoie) e `sw.js` tiene una copia
della pagina e dei file di dati. Con la rete si usa sempre la versione aggiornata; senza rete si apre l'ultima copia salvata
(senza prezzi in tempo reale). Per cambiare la strategia di cache basta alzare `VERSIONE` in `sw.js`.

## Dati completi del portafoglio

Importi, quantità, liquidità e versamenti non sono pubblici. `portfolio.json` e `pac.json` esistono solo in chiaro durante
l'aggiornamento e sono esclusi da git; nel repository stanno cifrati in `privato/`, e il sito legge `portafoglio.json` e
`piani.json`, generati da `scripts/pubblico.mjs`. Si usa `scripts/cassaforte.mjs` (`apri`, `chiudi`, `risigilla`).
`privato/chiavi.json` contiene le chiavi pubbliche dei destinatari. I workflow derivano la loro dal segreto
`TELEGRAM_BOT_TOKEN`: se si cambia il token, va rilanciato il workflow *Cassaforte* e poi `risigilla` da un altro
destinatario, prima del primo aggiornamento serale.
