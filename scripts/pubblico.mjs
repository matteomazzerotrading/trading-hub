// pubblico.mjs — dal portafoglio completo alle versioni pubbliche, senza importi, quantità, liquidità o versamenti.
// Tutto è riferito a un portafoglio che vale 100 il giorno della fotografia (piani di accumulo compresi): i pesi sono
// arrotondati al decimo di punto, lo storico contiene solo il rendimento ponderato per il tempo.
// Si scrive solo ciò che è elencato qui: un campo nuovo nei dati completi non finisce sul sito da solo.
import fs from 'node:fs';
import path from 'node:path';

const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const VIETATI = /"(qty|quote|comm|cash_usd|realized_pl_usd|dividends_usd|total_pl_usd|pl_usd|nominal|rata|rate|foto|versamenti_extra|amount|usd|storia|pl)"\s*:/;

// Chi investe in euro ha pagato ogni titolo al cambio di quel giorno: `fx_carico` è il cambio medio delle quote ancora
// detenute (le vendite tolgono i lotti più vecchi). Con questo il sito calcola il guadagno in euro: per un titolo in euro
// conta solo il prezzo, per uno in dollari il prezzo e il cambio. Si aggiunge a ogni chiusura (scripts/cassaforte.mjs).
export function cambiCarico(P, ROOT) {
  const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks.json'), 'utf8')).cambi.eurusd, S = P.snapshot;
  const al = g => { if (S && g === S.date) return S.eurusd; const i = B.d.findIndex(d => d > g); return i < 0 ? B.c.at(-1) : B.c[i]; };
  let base = 0;
  for (const p of P.positions) {
    let f = p.curr === 'EUR' ? p.fx_buy : null;
    if (!f) {
      const L = []; for (const o of (P.operazioni || []).filter(o => o.ticker === p.ticker && o.exchange === p.exchange).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.side < b.side ? -1 : 1)) {
        if (o.side === 'buy') { L.push([o.qty, o.price, al(o.date)]); continue; }
        let q = o.qty; while (q > 1e-9 && L.length) { const k = Math.min(q, L[0][0]); L[0][0] -= k; q -= k; if (L[0][0] < 1e-9) L.shift(); }
      }
      const usd = L.reduce((a, l) => a + l[0] * l[1], 0), eur = L.reduce((a, l) => a + l[0] * l[1] / l[2], 0); f = eur > 0 ? usd / eur : null;
    }
    if (f) p.fx_carico = Math.round(f * 1e5) / 1e5; else delete p.fx_carico;
    base += p.qty * p.avg_price * (p.curr === 'EUR' ? (p.fx_buy || S.eurusd) : 1) / (f || S.eurusd);
  }
  if (S) S.unrealized_base_eur = Math.round(base * 100) / 100;
  return P;
}

export function pubblica(P, C, ROOT) {
  const S = P.snapshot, fxS = S.eurusd, B = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks.json'), 'utf8')).cambi.eurusd;
  // cambio di chiusura di un giorno: la riga di un giorno della serie riporta la chiusura del giorno prima
  const fxH = new Map((P.history || []).filter(h => h.fx > 0).map(h => [h.date, h.fx]));   // cambio con cui è scritto ogni punto
  const fxAl = g => { if (g === S.date) return fxS; if (fxH.has(g)) return fxH.get(g); if (g >= B.d.at(-1)) return fxS; const i = B.d.findIndex(d => d > g); return B.c[i]; };
  const piani = ((C.stato || {}).piani || []).filter(p => p.valore > 0), pacEur = piani.reduce((a, p) => a + p.valore, 0), pacInv = piani.reduce((a, p) => a + p.investito, 0);
  const TV = S.summary.total_value_usd, T = TV + pacEur * fxS, U = 100 / T;

  // storico: ai rendimenti giornalieri del portafoglio TradingView si uniscono quelli dei piani, pesati sui valori del
  // giorno prima; le rate sono versamenti e non contano come guadagno (stesso calcolo di conPac() nella pagina)
  const storie = piani.map(p => p.storia || []).filter(x => x.length), date = [...new Set(storie.flatMap(x => x.map(r => r[0])))].sort(), idx = storie.map(() => -1), M = {};
  for (const d of date) { const x = M[d] = [0, 0, 0]; storie.forEach((st, k) => { while (idx[k] + 1 < st.length && st[idx[k] + 1][0] <= d) { idx[k]++; const r = st[idx[k]], q = idx[k] ? st[idx[k] - 1] : null; x[2] += q ? r[2] - q[2] : r[1]; } if (idx[k] >= 0) { x[0] += st[idx[k]][1]; x[1] += st[idx[k]][2]; } }); }
  const history = []; let j = -1, prima = null, perf = null;
  for (const h of P.history) {
    if (h.perf == null || !(h.value > 0)) continue;
    const fx = fxAl(h.date); let flusso = 0; while (j + 1 < date.length && date[j + 1] <= h.date) { j++; flusso += M[date[j]][2] * fx; }
    const pac = j >= 0 ? M[date[j]][0] * fx : 0;
    if (!prima) perf = h.perf;
    else perf = ((1 + perf / 100) * (1 + (prima.v * ((1 + h.perf / 100) / (1 + prima.p / 100) - 1) + pac - prima.pac - flusso) / (prima.v + prima.pac)) - 1) * 100;
    history.push({ date: h.date, perf: r2(perf), ...(h.fx > 0 ? { fx: h.fx } : {}) }); prima = { v: h.value, p: h.perf, pac };
  }
  const alloc = (P.allocation || []).map(a => ({ label: a.label, pct: r1(a.pct) }));
  const oggi = new Date().toISOString().slice(0, 10), un = new Date(); un.setUTCFullYear(un.getUTCFullYear() - 1); const da12 = un.toISOString().slice(0, 10);
  const div = f => (P.dividends || []).filter(f).reduce((a, x) => a + (x.usd || 0), 0);
  const ced = f => { let s = 0; for (const [t, b] of Object.entries(P.bond_terms || {})) { if (t.startsWith('_') || !b.since) continue; for (let y = +b.since.slice(0, 4); y <= +oggi.slice(0, 4); y++) for (const m of b.months) { const d = `${y}-${String(m).padStart(2, '0')}-${String(b.day || 1).padStart(2, '0')}`; if (d > b.since && d <= (b.until || oggi) && f({ date: d })) s += b.nominal * b.coupon_pct / 100 / b.months.length * (b.curr === 'EUR' ? (P.fx_cedole || {})[d] || fxS : 1); } } return s; };
  const inc = f => r1((div(f) + ced(f)) * U);
  const bond_terms = Object.fromEntries(Object.entries(P.bond_terms || {}).filter(([t]) => !t.startsWith('_')).map(([t, b]) => [t, { label: b.label, coupon_pct: b.coupon_pct, day: b.day, months: b.months, curr: b.curr, since: b.since, ...(b.until ? { until: b.until } : {}) }]));

  const fuori = {
    _comment: 'Versione pubblica: pesi, prezzi e rendimenti. Importi e quantità non sono pubblicati.', pubblico: true, updated: P.updated, source: P.source,
    summary: { total_value_usd: r2(TV * U), unrealized_pl_usd: r2(S.summary.unrealized_pl_usd * U), unrealized_pl_pct: S.summary.unrealized_pl_pct },
    history, allocation: alloc,
    positions: P.positions.map(p => { const s = S.positions[p.ticker] || {}, c = s.value_usd - s.unrealized_pl; return { ticker: p.ticker, name: p.name, exchange: p.exchange, type: p.type, class: p.class, avg_price: p.avg_price, curr: p.curr, fx_carico: p.fx_carico, alloc_pct: r1(p.alloc_pct), pl_pct: c > 0 ? r1(s.unrealized_pl / c * 100) : null }; }),
    snapshot: { date: S.date, eurusd: fxS, perf: (history.filter(h => h.date <= S.date).at(-1) || {}).perf ?? null, unrealized_base: r2(S.unrealized_base * U), unrealized_base_eur: r2(S.unrealized_base_eur * U), summary: { total_value_usd: r2(TV * U), unrealized_pl_usd: r2(S.summary.unrealized_pl_usd * U), unrealized_pl_pct: S.summary.unrealized_pl_pct },
      positions: Object.fromEntries(Object.entries(S.positions).map(([t, s]) => [t, { price: s.price, value_usd: r1(s.value_usd * U) }])) },
    dividends: (P.dividends || []).map(x => ({ date: x.date, ticker: x.ticker, exchange: x.exchange })), incassi_pct: { anno: inc(x => x.date.startsWith(oggi.slice(0, 4))), mesi12: inc(x => x.date >= da12) },
    bond_terms, classificazione: P.classificazione, operazioni: (P.operazioni || []).map(o => ({ date: o.date, ticker: o.ticker, exchange: o.exchange, side: o.side, price: o.price, curr: o.curr })),
  };
  const E = 1 / fxS;                                    // i piani sono in euro: in unità, valore / cambio
  const piani2 = { pubblico: true, stato: { aggiornato: (C.stato || {}).aggiornato, piani: ((C.stato || {}).piani || []).map(p => {
    const u = v => r2(v * fxS * U * E);
    return { id: p.id, nome: p.nome, descrizione: p.descrizione, giorno: p.giorno, prossima: p.prossima, valore: u(p.valore || 0), investito: u(p.investito || 0), rend: p.investito > 0 ? r1((p.valore / p.investito - 1) * 100) : null,
      strumenti: (p.strumenti || []).map(x => ({ isin: x.isin, ticker: x.ticker, nome: x.nome, tipo: x.tipo, tv: x.tv, paese: x.paese, settore: x.settore, simbolo: x.simbolo, prezzo: x.prezzo, data_prezzo: x.data_prezzo, valore: Math.round(r1((x.valore || 0) * fxS * U) * E * 1000) / 1000, rend: x.investito > 0 ? r1((x.valore / x.investito - 1) * 100) : null })) }; }) } };
  for (const [f, o] of [['portafoglio.json', fuori], ['piani.json', piani2]]) {
    const v = JSON.stringify(o).match(VIETATI); if (v) throw new Error(`${f}: il campo ${v[1]} non può essere pubblico`);
    fs.writeFileSync(path.join(ROOT, f), JSON.stringify(o, null, 1).replace(/\{\n\s+"date": ("[^"]+"),\n\s+"perf": ([^\n,]+)(?:,\n\s+"fx": ([^\n]+))?\n\s+\}/g, (m, d, p, x) => x ? `{"date": ${d}, "perf": ${p}, "fx": ${x}}` : `{"date": ${d}, "perf": ${p}}`) + '\n');
  }
}
