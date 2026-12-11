"""
test_momentum.py — verifica storica della Classifica Momentum sull'intero universo del sito (USA ed Europa).

Stessa regola della classifica settimanale (compute_momentum.py) e dell'indicatore di TradingView:
  ogni fine mese, tra i titoli sopra la media delle ultime 10 chiusure mensili, si prendono il 20% con il momentum 12-1
  più alto, separatamente per USA ed Europa, con lo stesso peso; si tengono H mesi (3, 6, 12) con portafogli
  sovrapposti (uno nuovo ogni mese, come in Jegadeesh-Titman); costo di 0,2% per ogni ingresso e uscita.
  Se in un mese il filtro non trova titoli, quella quota resta in liquidità a rendimento zero.
Confronto: tutti i titoli dell'universo con lo stesso peso. Statistiche: extra-rendimento annuo, t di Newey-West,
sottoperiodi, anni sopra e sotto, rendimento composto e ribasso massimo; anche il momentum senza filtro del trend.
Scrive momentum_test.json, che il sito mostra nella sezione Classifica Momentum.
Limite da tenere presente: l'universo è fatto di società quotate oggi (manca chi è fallito o uscito di borsa).
"""
import json, os, sys
from datetime import datetime, timezone
import numpy as np
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INIZIO = "2000-01"                      # primo mese di portafoglio
QUOTA, COSTO, MIN_TITOLI = 0.20, 0.002, 30
SOTTOPERIODI = (("2000-01", "2008-12"), ("2009-01", "2017-12"), ("2018-01", "2099-12"))


def scarica(meta):
    import yfinance as yf
    simboli, serie = sorted(meta), {}
    for i in range(0, len(simboli), 200):
        lotto = simboli[i:i + 200]
        try:
            df = yf.download(lotto, start="1998-01-01", interval="1mo", auto_adjust=True, group_by="ticker",
                             threads=True, progress=False)
        except Exception as e:
            print(f"Lotto {i // 200 + 1}: {e}"); continue
        for s in lotto:
            try:
                c = df[s]["Close"].dropna()
            except Exception:
                continue
            c = c[c > 0]
            if len(c) >= 24:
                c.index = pd.DatetimeIndex(c.index).to_period("M")
                serie[s] = c.groupby(level=0).last()      # una sola chiusura per mese
        print(f"Lotto {i // 200 + 1}: {len(serie)} titoli con dati")
    return pd.DataFrame(serie).sort_index()


def nw_t(x, lags=12):
    x = np.asarray(pd.Series(x).dropna(), float); n = len(x)
    if n < 24: return float("nan")
    e = x - x.mean(); s = e @ e / n
    for l in range(1, lags + 1):
        s += 2 * (1 - l / (lags + 1)) * (e[l:] @ e[:-l]) / n
    return float(x.mean() / np.sqrt(s / n))


def analizza(P, reg):
    """P: chiusure mensili (PeriodIndex, solo mesi chiusi); reg: Series simbolo -> 'USA' / 'Europa'."""
    R = P.pct_change(fill_method=None)
    R = R.mask((R > 2) | (R < -0.9))      # salti impossibili in un mese: errore di dato, il mese non conta
    # prezzi ricostruiti dai rendimenti puliti, così un errore di scala non entra nei segnali
    Q = (1 + R.fillna(0)).cumprod().where(P.notna())
    mom = Q.shift(1) / Q.shift(12) - 1
    trend = Q / Q.rolling(10).mean() - 1

    def pesi(sig):
        # il 20% migliore di ogni regione, poi tutti i titoli scelti con lo stesso peso (come il confronto)
        sel = pd.DataFrame(False, index=sig.index, columns=sig.columns)
        for r in ("USA", "Europa"):
            c = reg.index[reg == r].intersection(sig.columns)
            s = sig[c]; n = s.notna().sum(axis=1)
            sr = (s.rank(axis=1, pct=True, ascending=False) <= QUOTA) & s.notna()
            sr[n < MIN_TITOLI] = False
            sel[c] = sr
        return sel.astype(float).div(sel.sum(axis=1).replace(0, np.nan), axis=0).fillna(0)

    def tieni(W, H):
        Rf = R.fillna(0); out = pd.Series(0.0, index=R.index); inv = pd.Series(0.0, index=R.index)
        for h in range(1, H + 1):
            Wh = W.shift(h).fillna(0); i = Wh.sum(axis=1)
            out += ((Wh * Rf).sum(axis=1) - COSTO * i * ((h == 1) + (h == H))) / H
            inv += i / H
        return out, inv

    def ew_univ():
        out = []
        for r in ("USA", "Europa"):
            c = reg.index[reg == r].intersection(R.columns)
            out.append((R[c].mean(axis=1), R[c].notna().sum(axis=1)))
        n = out[0][1] + out[1][1]
        return (out[0][0].fillna(0) * out[0][1] + out[1][0].fillna(0) * out[1][1]) / n.replace(0, np.nan)

    bench = ew_univ()
    regole = {"trend": mom.where(trend > 0), "senza_filtro": mom}
    ris = {}
    for nome, sig in regole.items():
        W = pesi(sig)
        ris[nome] = {}
        for H in (3, 6, 12):
            rt, inv = tieni(W, H)
            # dal primo mese pienamente investito in poi, tutti i mesi: quando il filtro non trova titoli la quota resta in liquidità (a zero)
            idx = R.index[R.index >= max(pd.Period(INIZIO, "M"), inv[inv > 0.95].index.min())]
            ex = (rt - bench).loc[idx]
            eq, eqb = (1 + rt.loc[idx]).cumprod(), (1 + bench.loc[idx]).cumprod()
            anni = len(idx) / 12
            per_anno = ex.groupby(ex.index.year).apply(lambda x: ((1 + x).prod() - 1) * 100 if len(x) >= 6 else np.nan).dropna()
            ris[nome][f"h{H}"] = {
                "dal": str(idx[0]), "al": str(idx[-1]), "mesi": len(idx),
                "extra_annuo": round(ex.mean() * 1200, 2), "t": round(nw_t(ex), 2),
                "cagr": round((eq.iloc[-1] ** (1 / anni) - 1) * 100, 2), "cagr_bench": round((eqb.iloc[-1] ** (1 / anni) - 1) * 100, 2),
                "maxdd": round((eq / eq.cummax() - 1).min() * 100, 1), "maxdd_bench": round((eqb / eqb.cummax() - 1).min() * 100, 1),
                "vol": round(rt.loc[idx].std() * np.sqrt(12) * 100, 1), "vol_bench": round(bench.loc[idx].std() * np.sqrt(12) * 100, 1),
                "mesi_sopra": round((ex > 0).mean() * 100, 1),
                "anni_sopra": int((per_anno > 0).sum()), "anni": int(len(per_anno)),
                "sottoperiodi": [{"da": a[:4], "a": (b[:4] if b < "2090" else str(idx[-1])[:4]),
                                  "extra_annuo": round(ex[(ex.index >= pd.Period(a, "M")) & (ex.index <= pd.Period(b, "M"))].mean() * 1200, 2)}
                                 for a, b in SOTTOPERIODI],
                "per_anno": {str(k): round(v, 1) for k, v in per_anno.items()},
            }
        # stesse regole, regione per regione, a 6 mesi
        ris[nome]["regioni"] = {}
        for r in ("USA", "Europa"):
            c = reg.index[reg == r].intersection(W.columns)
            Wr = W[c].div(W[c].sum(axis=1).replace(0, np.nan), axis=0).fillna(0)
            rt, inv = tieni(Wr, 6)
            br = R[c].mean(axis=1)
            idx = R.index[R.index >= max(pd.Period(INIZIO, "M"), inv[inv > 0.95].index.min())]
            ex = (rt - br).loc[idx]
            ris[nome]["regioni"][r] = {"dal": str(idx[0]) if len(idx) else None, "extra_annuo": round(ex.mean() * 1200, 2), "t": round(nw_t(ex), 2)}
    n_mese = R.notna().sum(axis=1)
    sel = pesi(regole["trend"]).gt(0).sum(axis=1)
    return {
        "aggiornato": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "titoli": int(P.shape[1]), "titoli_usa": int((reg.reindex(P.columns) == "USA").sum()), "titoli_europa": int((reg.reindex(P.columns) == "Europa").sum()),
        "titoli_2000": int(n_mese.get(pd.Period(INIZIO, "M"), 0)), "titoli_oggi": int(n_mese.iloc[-1]),
        "in_portafoglio_medio": int(round(sel[sel > 0].mean())) if (sel > 0).any() else 0,
        "quota": QUOTA, "costo": COSTO, "regole": ris,
    }


def main():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from compute_momentum import universo
    meta = universo()
    P = scarica(meta)
    P = P[P.index < pd.Period(datetime.now(timezone.utc).strftime("%Y-%m"), "M")]   # solo mesi chiusi
    if P.shape[1] < 0.5 * len(meta):
        sys.exit(f"Solo {P.shape[1]} titoli con dati su {len(meta)}: tengo il test precedente.")
    reg = pd.Series({s: m["r"] for s, m in meta.items()})
    out = analizza(P, reg)
    json.dump(out, open(os.path.join(ROOT, "momentum_test.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for nome, r in out["regole"].items():
        for H in (3, 6, 12):
            x = r[f"h{H}"]
            print(f"{nome:13} H{H:<2} extra {x['extra_annuo']:+.2f}%/anno t={x['t']:.2f} | CAGR {x['cagr']:.1f}% vs {x['cagr_bench']:.1f}% | "
                  f"maxDD {x['maxdd']}% vs {x['maxdd_bench']}% | anni sopra {x['anni_sopra']}/{x['anni']} | "
                  + " ".join(f"{s['da']}-{s['a']}: {s['extra_annuo']:+.1f}" for s in x["sottoperiodi"]))
        print(nome, "per regione (6 mesi):", r["regioni"])


if __name__ == "__main__":
    main()
