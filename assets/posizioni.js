// Portafoglio: i movimenti di oggi e l'elenco delle posizioni (vista semplice, o tabella con le colonne scelte dal visitatore).
(function () {
    'use strict';
    const $ = s => document.querySelector(s), e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (v, d = 1) => Math.abs(v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }), pc = (v, d = 1) => v == null || !isFinite(v) ? '—' : (Math.abs(v) < .05 && d === 1 ? '' : v < 0 ? '−' : '+') + num(v, d) + '%';
    const cls = v => v == null || !isFinite(v) || Math.abs(v) < .005 ? '' : v < 0 ? 'neg' : 'pos';
    const pd = () => (typeof portfolioData !== 'undefined' && portfolioData) || null;
    const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

    // --- preferenze del visitatore, solo in questo browser
    const COLONNE = [
        ['gio', 'Oggi', 'Variazione dell\'ultima seduta'], ['anno', 'Ultimi 12 mesi', 'Andamento del prezzo e variazione in un anno'], ['valore', 'Valore', ''], ['peso', 'Peso', 'Senza i piani di accumulo'],
        ['carico', 'Dal carico', 'Rispetto al prezzo medio di acquisto, senza dividendi. In euro conta anche il cambio dal giorno dell\'acquisto'], ['pl', 'Guadagno', 'Guadagno o perdita non realizzati'], ['fv', 'Fair value', 'Il giudizio del mio modello sul prezzo di adesso'],
        ['tbo', 'Segnale TBO', 'L\'ultimo segnale della strategia nelle ultime due settimane'], ['div', 'Dividendo', 'Rendimento lordo sul prezzo attuale'], ['qta', 'Quantità', ''], ['medio', 'Prezzo medio', ''], ['trim', 'Prossima trimestrale', ''],
    ];
    // importi e quantità ci sono solo nella vista privata
    const SOLDI = ['valore', 'pl', 'qta'], pub = () => !!(pd() && pd().pubblico), colonne = () => COLONNE.filter(c => !pub() || !SOLDI.includes(c[0]));
    const BASE = ['gio', 'valore', 'peso', 'carico', 'fv', 'tbo', 'div'];
    let S = { vista: 's', mostra: 'gio', ord: 'peso', verso: -1, col: BASE };
    try { const j = JSON.parse(localStorage.getItem('mm_posizioni') || '{}'); S = { ...S, ...j }; S.col = (Array.isArray(S.col) ? S.col : BASE).filter(c => COLONNE.some(x => x[0] === c)); if (!S.col.length) S.col = BASE; } catch (_) {}
    const salva = () => { try { localStorage.setItem('mm_posizioni', JSON.stringify(S)); } catch (_) {} };
    let tutte = false, perf = {}, perfChiesto = false, extChiesto = false;

    // --- valore e guadagno di una posizione, in dollari: la fotografia della sera più quello che è successo da allora.
    // Nella vista in euro il costo è quello pagato in euro il giorno dell'acquisto (fx_carico), riportato al cambio di oggi:
    // così la percentuale è il rendimento in euro e l'importo, diviso per il cambio di oggi, il guadagno in euro.
    window.posDati = p => {
        const P = pd(), L = typeof portLive !== 'undefined' && portLive && portLive.pos ? portLive.pos[p.ticker] : null, v0 = P.pubblico ? ((P.snapshot.positions || {})[p.ticker] || {}).value_usd || 0 : p.alloc_pct / 100 * P.summary.total_value_usd;
        const D = L ? { v: L.v, pl: p.unrealized_pl + L.v - L.da, gio: L.gio, c: L.c, t: L.t } : { v: v0, pl: p.unrealized_pl, gio: null, c: null, t: null };
        if (inEuro() && p.fx_carico > 0) D.pl = D.v - (D.v - D.pl) * (L ? fxOra() : P.snapshot.eurusd) / p.fx_carico;
        return D;
    };
    // la scheda del sito: stesso simbolo sulla stessa borsa, perché lo stesso ticker può essere un'altra società altrove
    function scheda(p) {
        const tv = p.exchange + ':' + p.ticker, D = typeof db !== 'undefined' ? db : {};
        if (D[p.ticker] && D[p.ticker].tv === tv) return D[p.ticker];
        const k = Object.keys(D).find(x => D[x].tv === tv); if (k) return D[k];
        const X = typeof fvExtDati !== 'undefined' && fvExtDati, kx = X && Object.keys(X).find(x => X[x].tv === tv); return kx ? X[kx] : null;
    }
    function dati(p) {
        const d = posDati(p), s = scheda(p), c0 = d.v - d.pl, f = perf[p.exchange + ':' + p.ticker] || null, tv = p.exchange + ':' + p.ticker;
        const o = { p, s, l: posLabel(p), n: p.name, valore: d.v, pl: d.pl, gio: d.gio, t: d.t, carico: c0 > 0 ? d.pl / c0 * 100 : null, peso: p.alloc_pct, f, anno: f ? f[0] : null, div: s && s.divYield > 0 ? s.divYield : null, qta: p.qty, medio: p.avg_price, trim: s && s.earn_next && new Date(s.earn_next + 'T23:00:00') > Date.now() ? s.earn_next : null, apre: p.type === 'stock' };
        const px = d.c || (s && parseFloat(s.price)); o.verd = s && px > 0 && typeof fvVerdict === 'function' ? fvVerdict(s, px) : null; if (o.verd && o.verd.key === 'na') o.verd = null;
        const G = typeof tboData !== 'undefined' && tboData && tboData.segnali || [], g = G.filter(r => (r.k === 'c' || r.k === 'x') && r.tv === tv).sort((a, b) => a.d < b.d ? 1 : -1)[0]; o.seg = g || null;
        return o;
    }
    const VAL = { gio: o => o.gio, anno: o => o.anno, valore: o => o.valore, peso: o => o.peso, carico: o => o.carico, pl: o => o.pl, fv: o => o.verd && o.verd.pot != null ? o.verd.pot : o.verd ? ({ sotto: 2, equa: 1, sopra: 0 })[o.verd.cat] : null, tbo: o => o.seg ? +o.seg.d.replace(/-/g, '') : null, div: o => o.div, qta: o => o.qta, medio: o => o.medio, trim: o => o.trim ? -o.trim.replace(/-/g, '') : null, nome: o => o.l };
    const ordina = R => { const f = VAL[S.ord] || VAL.peso; return R.sort((a, b) => { const x = f(a), y = f(b); if (x == null && y == null) return b.peso - a.peso; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * S.verso || b.peso - a.peso; }); };

    // --- un anno di prezzo in sei punti, dalle variazioni pubblicate da TradingView
    const TEMPI = [-12, -6, -3, -1, -.23, 0];
    function linea(o, W = 74, H = 28) {
        const st = o.p.type === 'bond' && typeof obblDati !== 'undefined' && obblDati && obblDati.storia && obblDati.storia[o.p.ticker];
        if (st && st.length > 5) {
            // una chiusura al giorno, sulla stessa scala di 12 mesi delle azioni: la linea comincia da quando seguo il titolo
            const ora = Date.now(), X = st.map(([d, p]) => [(1 - (ora - Date.parse(d + 'T17:00')) / 31557e6) * (W - 4) + 2, p]).filter(p => p[0] >= 1), lo = Math.min(...X.map(p => p[1])), hi = Math.max(...X.map(p => p[1])), y = v => H - 4 - (v - lo) / (hi - lo || 1) * (H - 8), v = (X[X.length - 1][1] / X[0][1] - 1) * 100, U = X[X.length - 1];
            return `<svg class="pos-linea ${cls(v)}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${pc(v)} da quando lo seguo"><polyline points="${X.map(p => p[0].toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ')}"/><circle cx="${U[0].toFixed(1)}" cy="${y(U[1]).toFixed(1)}" r="2.4"/></svg>`;
        }
        if (!o.f || o.f.some(v => v == null || v <= -100)) return '<span class="pos-vuoto"></span>';
        const V = [...o.f.map(v => 100 / (1 + v / 100)), 100], lo = Math.min(...V), hi = Math.max(...V), P = V.map((v, i) => [(TEMPI[i] + 12) / 12 * (W - 4) + 2, H - 4 - (v - lo) / (hi - lo || 1) * (H - 8)]);
        return `<svg class="pos-linea ${cls(o.anno)}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="In 12 mesi ${pc(o.anno, 0)}"><polyline points="${P.map(p => p.map(z => z.toFixed(1)).join(',')).join(' ')}"/><circle cx="${P[5][0]}" cy="${P[5][1].toFixed(1)}" r="2.4"/></svg>`;
    }
    const giorno = d => { const [, m, g] = d.split('-'); return `${+g} ${MESI[+m - 1]}`; };
    const valuta = c => c === 'EUR' ? '€' : c === 'USD' ? '$' : c === 'GBP' ? '£' : c || '';
    const CELLA = {
        gio: o => `<b class="${cls(o.gio)}">${pc(o.gio, 2)}</b>`, anno: o => `${linea(o)}<span class="${cls(o.anno)}">${pc(o.anno, 0)}</span>`, valore: o => fmtV(o.valore, { dec: 0 }), peso: o => num(o.peso) + '%', carico: o => `<b class="${cls(o.carico)}">${pc(o.carico)}</b>`,
        pl: o => `<span class="${cls(o.pl)}">${fmtV(o.pl, { dec: 0, segno: true })}</span>`, fv: o => o.verd ? `<span class="pos-fv" style="color:${o.verd.colore}">${e(o.verd.breve.charAt(0) + o.verd.breve.slice(1).toLowerCase())}</span>` : '—',
        tbo: o => o.seg ? `<span class="${o.seg.k === 'c' ? 'pos' : 'amb'}">${o.seg.k === 'c' ? 'Compra' : 'Chiusa all\'80%'}</span><small>${giorno(o.seg.d)}</small>` : '—', div: o => o.div ? num(o.div) + '%' : '—', qta: o => o.qta.toLocaleString('it-IT'), medio: o => `${num(o.medio, 2)} ${valuta(o.p.curr)}`, trim: o => o.trim ? giorno(o.trim) : '—',
    };
    const VOCI = [['gio', 'Oggi'], ['anno', 'Un anno'], ['carico', 'Dal carico'], ['peso', 'Peso']];
    const nome = o => `<span class="pos-nome"><b>${e(o.l)}</b><small>${e(o.l === o.p.ticker ? o.n : (o.p.curr === 'EUR' ? 'Titolo di Stato in euro' : 'Titolo di Stato in dollari'))}</small></span>`;

    function comandi() {
        const c = $('#posiz-comandi'); if (!c || c.contains(document.activeElement)) return;
        document.querySelectorAll('[data-posvista]').forEach(b => { const a = b.dataset.posvista === S.vista; b.classList.toggle('active', a); b.setAttribute('aria-pressed', a); });
        if (S.vista === 's') c.innerHTML = `<label>Mostra <select class="screener-search" data-pos="mostra">${VOCI.map(([k, n]) => `<option value="${k}"${S.mostra === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Ordina per <select class="screener-search" data-pos="ord">${[['peso', 'Peso'], ['gio', 'Oggi'], ['anno', 'Un anno'], ['carico', 'Dal carico'], ['nome', 'Nome']].map(([k, n]) => `<option value="${k}"${S.ord === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
        else { const ap = c.querySelector('details') && c.querySelector('details').open; c.innerHTML = `<details class="pos-colonne"${ap ? ' open' : ''}><summary class="sch-btn">Colonne</summary><div role="group" aria-label="Colonne da mostrare">${colonne().map(([k, n]) => `<label><input type="checkbox" data-col="${k}"${S.col.includes(k) ? ' checked' : ''}> ${n}</label>`).join('')}<button type="button" class="sch-btn" data-col-base>Ripristina</button></div></details><span class="pos-aiuto">Tocca un'intestazione per ordinare</span>`; }
    }
    function corpo(R) {
        const box = $('#posiz-corpo'); if (!box) return;
        const N = innerWidth < 760 ? 8 : 10, V = tutte ? R : R.slice(0, N), piu = $('#posiz-piu');
        if (S.vista === 's') box.innerHTML = `<div class="pos-lista">${V.map(o => { const t = o.apre ? 'button' : 'div'; return `<${t}${o.apre ? ` type="button" data-titolo="${e(o.p.ticker)}"` : ''} class="pos-riga">${nome(o)}${linea(o)}<span class="pos-num"><b>${pub() ? num(o.peso) + '%' : fmtV(o.valore, { dec: 0 })}</b><span class="${S.mostra === 'peso' ? '' : cls(VAL[S.mostra](o))}">${S.mostra === 'peso' ? (pub() ? 'peso' : num(o.peso) + '%') : pc(VAL[S.mostra](o), S.mostra === 'gio' ? 2 : 1)}</span></span></${t}>`; }).join('')}</div>`;
        else {
            const w = box.querySelector('.pos-tab'), sx = w ? w.scrollLeft : 0, C = colonne().filter(c => S.col.includes(c[0])), th = (k, n, t) => `<th scope="col" aria-sort="${S.ord === k ? (S.verso < 0 ? 'descending' : 'ascending') : 'none'}"><button type="button" data-ord="${k}"${t ? ` title="${e(t)}"` : ''}>${n}</button></th>`;
            box.innerHTML = `<div class="pos-tab" tabindex="0" role="region" aria-label="Tabella delle posizioni"><table><thead><tr>${th('nome', 'Titolo')}${C.map(c => th(...c)).join('')}</tr></thead><tbody>${V.map(o => `<tr${o.apre ? ` data-titolo="${e(o.p.ticker)}"` : ''}><th scope="row">${o.apre ? `<button type="button">${nome(o)}</button>` : nome(o)}</th>${C.map(c => `<td>${CELLA[c[0]](o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
            box.firstElementChild.scrollLeft = sx;
        }
        if (piu) { piu.hidden = R.length <= N; piu.textContent = tutte ? `Mostra solo le prime ${N}` : `Mostra tutte le ${R.length} posizioni`; }
    }
    function movimenti(R) {
        const s = $('#mov'), c = $('#mov-corpo'); if (!s || !c) return;
        const M = R.filter(o => o.gio != null && Math.abs(o.gio) >= .005).sort((a, b) => b.gio - a.gio), su = M.filter(o => o.gio > 0).slice(0, 3), giu = M.filter(o => o.gio < 0).slice(-3).reverse();
        if (!M.length) { s.hidden = true; return; } s.hidden = false;
        const iso = t => new Date(t * 1000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }), ult = M.map(o => o.t).filter(Boolean).sort((a, b) => b - a)[0], oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
        $('#mov-t').textContent = !ult || iso(ult) === oggi ? 'I movimenti di oggi' : `I movimenti di ${new Date(ult * 1000).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' })}`;
        const max = Math.max(...[...su, ...giu].map(o => Math.abs(o.gio))), col = (t, A, vuoto) => `<div><h4>${t}</h4>${A.length ? A.map(o => { const t = o.apre ? 'button' : 'div'; return `<${t}${o.apre ? ` type="button" data-titolo="${e(o.p.ticker)}"` : ''} class="mov-riga"><span><b>${e(o.l)}</b><small>${e(o.n)}</small></span><i class="${cls(o.gio)}" style="--w:${(Math.abs(o.gio) / max * 100).toFixed(0)}%"></i><strong class="${cls(o.gio)}">${pc(o.gio, 2)}</strong></${t}>`; }).join('') : `<p>${vuoto}</p>`}</div>`;
        c.innerHTML = col('Salgono di più', su, 'Nessun titolo in rialzo.') + col('Scendono di più', giu, 'Nessun titolo in ribasso.');
    }
    window.posizioni = function () {
        const P = pd(), s = $('#posizioni'); if (!s || !P || !P.positions || !P.summary || typeof fmtV !== 'function') return; s.hidden = false;
        const R = P.positions.map(dati); $('#posiz-t').textContent = `Posizioni (${R.length})`; movimenti(R); comandi(); corpo(ordina(R));
        if (!perfChiesto) { perfChiesto = true; chiediPerf(P); }
        if (S.vista === 'c' && !extChiesto && typeof caricaFvExt === 'function' && R.some(o => o.apre && !o.s)) { extChiesto = true; caricaFvExt().then(posizioni, () => {}); }
    };
    async function chiediPerf(P) {
        try {
            const r = await fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(10000), body: JSON.stringify({ symbols: { tickers: P.positions.map(p => p.exchange + ':' + p.ticker) }, columns: ['Perf.Y', 'Perf.6M', 'Perf.3M', 'Perf.1M', 'Perf.W'] }) });
            for (const x of ((await r.json()).data || [])) if (x.d.some(v => v != null)) perf[x.s] = x.d; posizioni();
        } catch (_) {}
    }
    document.addEventListener('mm-port-live', () => { posizioni(); if (window.posizioni3D) posizioni3D(); });
    document.addEventListener('click', ev => {
        const ap = $('.pos-colonne[open]'); if (ap && !ap.contains(ev.target)) ap.open = false;
        const v = ev.target.closest('[data-posvista]'); if (v) { S.vista = v.dataset.posvista; salva(); posizioni(); return; }
        const o = ev.target.closest('[data-ord]'); if (o) { const k = o.dataset.ord; if (S.ord === k) S.verso *= -1; else { S.ord = k; S.verso = k === 'nome' || k === 'medio' ? 1 : -1; } salva(); posizioni(); const b = $(`[data-ord="${k}"]`); if (b) b.focus({ preventScroll: true }); return; }
        if (ev.target.closest('[data-col-base]')) { S.col = BASE; salva(); document.activeElement.blur(); posizioni(); return; }
        if (ev.target.closest('#posiz-piu')) { tutte = !tutte; posizioni(); if (!tutte) $('#posizioni').scrollIntoView({ block: 'start' }); return; }
        const t = ev.target.closest('#posizioni [data-titolo], #mov [data-titolo]'); if (t) apriTitolo(t.dataset.titolo);
    });
    document.addEventListener('change', ev => {
        const a = ev.target.closest('[data-pos]'); if (a) { S[a.dataset.pos] = a.value; if (a.dataset.pos === 'ord') S.verso = a.value === 'nome' ? 1 : -1; salva(); posizioni(); return; }
        const c = ev.target.closest('[data-col]'); if (c) { S.col = COLONNE.map(x => x[0]).filter(k => k === c.dataset.col ? c.checked : S.col.includes(k)); if (!S.col.length) { S.col = [c.dataset.col]; c.checked = true; } salva(); posizioni(); }
    });
    posizioni();
})();
