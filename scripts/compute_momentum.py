"""
compute_momentum.py — Classifica Momentum (seconda strategia del sito), aggiornata una volta alla settimana.

Universo: i titoli del sito (data.json) più le società americane ed europee di tbo_state_ext.json (le stesse dei segnali
TBO, con almeno 2 miliardi di capitalizzazione). Per ogni titolo scarica da Yahoo Finance le chiusure MENSILI degli ultimi
due anni, rettificate per dividendi e frazionamenti, e calcola:
  punteggio  = momentum 12-1: rendimento dalla chiusura di 12 mesi fa a quella del mese scorso (si salta il mese in corso)
  m6         = momentum 6-1, stessa logica su 6 mesi
  d          = distanza del prezzo di oggi dalla media delle ultime 10 chiusure mensili (il "trend a 10 mesi")
Un titolo è in trend se d > 0. Tra i titoli in trend di ciascuna regione (USA, Europa) entra in classifica il 20% con il
punteggio più alto: è la stessa regola dell'indicatore "Momentum Scanner 12-1 + Trend 10M" di TradingView e del test
storico. Scrive momentum.json; se qualcosa va storto resta il file della settimana prima.
"""
import json, os, sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUOTA = 0.20                       # il 20% migliore dei titoli in trend
SUFFISSI_EU = {"MI", "DE", "F", "PA", "AS", "BR", "LS", "MC", "L", "SW", "ST", "HE", "CO", "OL", "VI", "IR"}
BORSE_EU = {"MIL", "XETR", "FWB", "EURONEXT", "BME", "LSE", "SIX", "OMXSTO", "OMXHEX", "OMXCOP", "OSL", "VIE", "EPA", "AMS"}


def universo():
    """{simbolo Yahoo: {k: chiave del sito, n: nome, tv: simbolo TradingView, r: regione}}"""
    dati = json.load(open(os.path.join(ROOT, "data.json"), encoding="utf-8"))
    db, alias = dati.get("db", {}), dati.get("aliases", {})
    out = {}
    for t, x in db.items():
        yf_s = x.get("yf") or t
        borsa = (x.get("tv") or "").split(":")[0] or x.get("ex", "")
        reg = "Europa" if borsa in BORSE_EU or yf_s.split(".")[-1] in SUFFISSI_EU and "." in yf_s else "USA"
        out[yf_s] = {"k": t, "n": x.get("name") or t, "tv": x.get("tv"), "r": reg}
    p = os.path.join(ROOT, "tbo_state_ext.json")
    if os.path.exists(p):
        for s, x in json.load(open(p, encoding="utf-8"))["titoli"].items():
            if s in out or not x.get("tv"):
                continue
            if s.endswith(".L") and s[:1] == "0":         # linee di Londra di società estere (es. 0K6M.L = Netlist): doppioni
                continue
            if "." in s:                                   # come chiaveExt nel sito
                k = s
            else:
                t = x["tv"].split(":")[-1] or s
                k = t + ".US" if t in db or t in alias else t
            reg = "Europa" if "." in s and s.split(".")[-1] in SUFFISSI_EU else "USA"
            out[s] = {"k": k, "n": x.get("n") or s, "tv": x.get("tv"), "r": reg}
    return out


def misure(c):
    """c: chiusure mensili, l'ultima è il mese in corso. Ritorna (punteggio, m6, d) oppure None."""
    c = [float(v) for v in c if v == v and v > 0]
    if len(c) < 13:
        return None
    rapp = [c[i] / c[i - 1] for i in range(len(c) - 12, len(c))]
    if max(rapp) > 5 or min(rapp) < 0.1:               # salti impossibili in un mese: probabile errore di dato
        return None
    m12 = c[-2] / c[-13] - 1
    m6 = c[-2] / c[-7] - 1
    d = c[-1] / (sum(c[-10:]) / 10) - 1
    return m12, m6, d


def classifica(meta, chiusure, precedente=None, oggi=None):
    """meta: {sym: {...}}, chiusure: {sym: [chiusure mensili]}. Ritorna il contenuto di momentum.json."""
    oggi = oggi or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    righe = []
    for s, c in chiusure.items():
        m = misure(c)
        if m and s in meta:
            righe.append({**meta[s], "y": s, "s": m[0], "m6": m[1], "d": m[2]})
    prima = {x["k"]: x for x in (precedente or {}).get("titoli", [])}
    titoli, regioni = [], {}
    for reg in ("USA", "Europa"):
        tutte = [x for x in righe if x["r"] == reg]
        trend = sorted([x for x in tutte if x["d"] > 0], key=lambda x: -x["s"])
        n_top = int(round(len(trend) * QUOTA))
        regioni[reg] = {"universo": len(tutte), "in_trend": len(trend), "in_classifica": n_top}
        for i, x in enumerate(trend[:n_top]):
            titoli.append({"k": x["k"], "n": x["n"], "tv": x["tv"], "r": reg, "pos": i + 1,
                           "s": round(x["s"] * 100, 1), "m6": round(x["m6"] * 100, 1), "d": round(x["d"] * 100, 1),
                           "dal": prima[x["k"]]["dal"] if x["k"] in prima else oggi})
    nuovi = {x["k"] for x in titoli}
    usciti = [{"k": x["k"], "n": x["n"], "tv": x.get("tv"), "r": x["r"]} for x in prima.values() if x["k"] not in nuovi]
    return {"aggiornato": oggi, "fonte": "Yahoo Finance, chiusure mensili rettificate", "quota": QUOTA,
            "regioni": regioni, "titoli": titoli, "usciti": usciti}


def main():
    meta = universo()
    import yfinance as yf
    simboli = sorted(meta)
    chiusure = {}
    for i in range(0, len(simboli), 200):
        lotto = simboli[i:i + 200]
        try:
            df = yf.download(lotto, period="2y", interval="1mo", auto_adjust=True, group_by="ticker", threads=True, progress=False)
        except Exception as e:
            print(f"Lotto {i // 200 + 1}: {e}"); continue
        for s in lotto:
            try:
                c = df[s]["Close"].dropna()
            except Exception:
                continue
            if len(c) >= 13:
                chiusure[s] = list(c.values)
    print(f"Chiusure mensili: {len(chiusure)}/{len(simboli)}")
    if len(chiusure) < 0.5 * len(simboli):
        sys.exit("Troppi titoli senza dati: tengo la classifica della settimana prima.")
    p = os.path.join(ROOT, "momentum.json")
    prec = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None
    out = classifica(meta, chiusure, prec)
    json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for reg, r in out["regioni"].items():
        print(f"{reg}: {r['in_classifica']} in classifica su {r['in_trend']} in trend ({r['universo']} titoli con dati)")


if __name__ == "__main__":
    main()
