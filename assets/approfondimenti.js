/* Approfondimenti: bilanci, notizie e documenti nella scheda del titolo; confronto tra titoli; agenda della settimana;
   tassi e obbligazioni; ETF dei piani di accumulo. Usa le funzioni della pagina (db, fetchJson, apriTitolo…).
   I bilanci si leggono dallo screener pubblico di TradingView quando si apre un titolo, come le quotazioni. */
(function () {
    const $ = s => document.getElementById(s);
    const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (v, d = 1) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
    const pct = (v, d = 1, segno) => v == null || !isFinite(v) ? '—' : (v < 0 ? '−' : segno && v > 0 ? '+' : '') + num(Math.abs(v), d) + '%';
    const grande = v => { if (v == null || !isFinite(v)) return '—'; const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e12 ? s + num(a / 1e12, 2) + ' mila mld' : a >= 1e9 ? s + num(a / 1e9, a >= 1e11 ? 0 : 1) + ' mld' : s + num(a / 1e6, 0) + ' mln'; };
    const isoL = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const giorno = (iso, o) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', o || { day: 'numeric', month: 'short' });
    const maiusc = s => s.charAt(0).toUpperCase() + s.slice(1);
    const seg = (id, voci, val, et) => `<div id="${id}" class="appr-seg" role="group" aria-label="${et}">${voci.map(([k, n]) => `<button type="button" class="perf-period-btn${k === val ? ' active' : ''}" data-v="${k}" aria-pressed="${k === val}">${n}</button>`).join('')}</div>`;
    const simbolo = (t, d) => (d && d.tv) || (d && d.ex ? d.ex + ':' + t : null);

    async function scan(simboli, colonne) {
        const r = await fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(12000),
            body: JSON.stringify({ symbols: { tickers: simboli }, columns: colonne, price_conversion: { to_symbol: true } }) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return Object.fromEntries(((await r.json()).data || []).map(x => [x.s, Object.fromEntries(colonne.map((c, i) => [c, x.d[i]]))]));
    }

    // ------------------------------------------------------------ bilanci
    const COL = ['currency', 'fiscal_period_fy_h', 'total_revenue_fy_h', 'gross_profit_fy_h', 'ebitda_fy_h', 'net_income_fy_h', 'free_cash_flow_fy_h', 'total_debt_fy_h', 'earnings_per_share_diluted_fy_h',
        'dps_common_stock_prim_issue_fy_h', 'total_revenue_fy', 'net_debt_fq', 'ebitda_ttm', 'price_earnings_ttm', 'enterprise_value_ebitda_ttm', 'price_free_cash_flow_ttm', 'price_book_fq', 'dividends_yield_current',
        'return_on_invested_capital_fq', 'close', 'price_52_week_high', 'price_52_week_low', 'Perf.YTD', 'Perf.Y', 'Perf.5Y', 'number_of_employees', 'market_cap_basic'];
    const cacheB = {};
    function bilancio(sim) {
        if (!cacheB[sim]) cacheB[sim] = scan([sim], COL).then(r => {
            const x = r[sim]; if (!x) return null;
            const anni = x.fiscal_period_fy_h || [], rev = x.total_revenue_fy_h || [];
            // lo storico può essere in un'unità diversa dalla quotazione (sterline e pence): si riporta alla valuta del titolo
            let f = x.total_revenue_fy && rev[0] ? x.total_revenue_fy / rev[0] : 1; if (Math.abs(f - 1) < 0.02) f = 1;
            const cent = x.currency === 'GBX' || x.currency === 'USX', div = cent ? 100 : 1, k = f / div;
            const val = cent ? (x.currency === 'GBX' ? 'GBP' : 'USD') : x.currency;
            const S = anni.map((a, i) => {
                const g = (c, m = k) => { const v = (x[c] || [])[i]; return v == null ? null : v * m; };
                const R = g('total_revenue_fy_h'), E = g('net_income_fy_h'), EP = (x.earnings_per_share_diluted_fy_h || [])[i], En = (x.net_income_fy_h || [])[i];
                return { a, rev: R, lordo: g('gross_profit_fy_h'), ebitda: g('ebitda_fy_h'), utile: E, fcf: g('free_cash_flow_fy_h'), debito: g('total_debt_fy_h'),
                    eps: EP == null ? null : EP * k, dps: (x.dps_common_stock_prim_issue_fy_h || [])[i] == null ? null : x.dps_common_stock_prim_issue_fy_h[i] * k,
                    azioni: En != null && EP != null && Math.abs(EP) > 0.05 && En / EP > 0 ? En / EP : null };
            }).filter(r => r.rev != null || r.utile != null).slice(0, 10).reverse();
            return { x, S, val, banca: S.length > 0 && S.every(r => r.ebitda == null) };
        }).catch(er => { delete cacheB[sim]; throw er; });
        return cacheB[sim];
    }
    const crescita = (S, c) => { const v = S.filter(r => r[c] != null); if (v.length < 3) return null; const a = v[0], b = v[v.length - 1]; return a[c] > 0 && b[c] > 0 && b.a > a.a ? (Math.pow(b[c] / a[c], 1 / (b.a - a.a)) - 1) * 100 : null; };
    const debEbitda = B => B && !B.banca && B.x.ebitda_ttm > 0 && B.x.net_debt_fq != null ? B.x.net_debt_fq / B.x.ebitda_ttm : null;
    function barre(S, c, fmt) {
        const v = S.map(r => r[c]), ok = v.filter(z => z != null); if (ok.length < 2) return '';
        const hi = Math.max(0, ...ok), lo = Math.min(0, ...ok), sp = hi - lo || 1, H = 92, w = 100 / S.length;
        return `<canvas data-barre="${e(JSON.stringify(v.map(z => z == null ? null : +z.toPrecision(5))))}" aria-hidden="true"></canvas>
            <div class="bil-tocca">${S.map(r => `<span title="${r.a}: ${e(fmt(r[c]))}"></span>`).join('')}</div>`;
    }
    const GRAFICI = [['rev', 'Ricavi'], ['utile', 'Utile netto'], ['fcf', 'Free cash flow', 'fcf'], ['debito', 'Debito totale'], ['eps', 'Utile per azione'], ['dps', 'Dividendo per azione'], ['azioni', 'Azioni in circolazione']];
    let corrente = null;
    async function renderBilancio(t, d) {
        const box = $('appr-bilancio'); if (!box) return;
        const sim = simbolo(t, d); corrente = t; if (!sim) { box.hidden = true; return; }
        box.hidden = false; box.innerHTML = '<div class="sch-titoletto">Bilanci degli ultimi dieci anni</div><p class="appr-nota"><span class="candele" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>Carico i bilanci…</p>';
        let B = null; try { B = await bilancio(sim); } catch (er) {}
        if (corrente !== t) return;
        if (!B || B.S.length < 2) { box.innerHTML = '<div class="sch-titoletto">Bilanci degli ultimi dieci anni</div><p class="appr-nota">Per questo titolo i bilanci non sono disponibili ora.</p>'; return; }
        const { S, x, val, banca } = B, u = S[S.length - 1], per = c => c === 'eps' || c === 'dps';
        const fmt = c => v => v == null ? 'dato mancante' : per(c) ? num(v, 2) + ' ' + val : c === 'azioni' ? grande(v) : grande(v) + ' ' + val;
        const marg = (r, c) => r.rev > 0 && r[c] != null ? r[c] / r.rev * 100 : null, dE = debEbitda(B);
        const kpi = [['Prezzo / utili', num(x.price_earnings_ttm)], ['EV / EBITDA', num(x.enterprise_value_ebitda_ttm)], ['Prezzo / free cash flow', banca ? '—' : num(x.price_free_cash_flow_ttm)], ['Prezzo / patrimonio', num(x.price_book_fq)],
            ['ROIC', pct(x.return_on_invested_capital_fq)], ['Debito netto / EBITDA', dE == null ? '—' : dE < 0 ? 'cassa netta' : num(dE)]];
        const g = GRAFICI.filter(([c]) => !(banca && (c === 'fcf' || c === 'debito'))).map(([c, n, gl]) => { const b = barre(S, c, fmt(c)); if (!b || S.every(r => !r[c])) return ''; const cr = crescita(S, c);
            return `<figure class="bil-g"><figcaption><span${gl ? ` data-gl="${gl}"` : ''}>${n}</span><b>${fmt(c)(u[c])}</b></figcaption><div class="bil-svg">${b}</div><div class="bil-assi"><span>${S[0].a}</span><span>${cr == null ? '' : pct(cr, 1, true) + " l'anno"}</span><span>${u.a}</span></div></figure>`; }).join('');
        const righe = [['Ricavi', r => grande(r.rev)], ['Margine lordo', r => pct(marg(r, 'lordo'))], ['Margine netto', r => pct(marg(r, 'utile'))], ...(banca ? [] : [['Margine di free cash flow', r => pct(marg(r, 'fcf'))], ['Debito totale', r => grande(r.debito)]]),
            ['Utile netto', r => grande(r.utile)], ...(banca ? [] : [['Free cash flow', r => grande(r.fcf)]]), ['Utile per azione', r => num(r.eps, 2)], ['Dividendo per azione', r => r.dps ? num(r.dps, 2) : '—']];
        const p52 = x.price_52_week_high > x.price_52_week_low ? (x.close - x.price_52_week_low) / (x.price_52_week_high - x.price_52_week_low) * 100 : null;
        box.innerHTML = `<div class="appr-testa"><div class="sch-titoletto">Bilanci degli ultimi dieci anni</div><button type="button" class="sch-btn" data-confronta="${e(t)}">Confronta con altri</button></div>
            <div class="bil-kpi">${kpi.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
            ${p52 == null ? '' : `<div class="bil-52"><span>Minimo a 52 settimane</span><div><i style="left:${Math.min(100, Math.max(0, p52)).toFixed(0)}%"></i></div><span>Massimo</span></div>`}
            <div class="bil-griglia">${g}</div>
            <details class="bil-tab"><summary>Tutti i numeri, anno per anno</summary><div class="screener-table-wrap" style="overflow-x:auto;"><table class="screener-table"><thead><tr><th>${val}</th>${S.map(r => `<th>${r.a}</th>`).join('')}</tr></thead>
                <tbody>${righe.map(([n, f]) => `<tr><td>${n}</td>${S.map(r => `<td class="mono-font">${f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
            <p class="appr-nota">Esercizi annuali già chiusi, in ${val}; se la società pubblica i conti in un'altra valuta sono convertiti. La crescita è la media annua composta tra il primo e l'ultimo anno.${banca ? ' Per banche e assicurazioni free cash flow e debito non sono significativi e non compaiono.' : ''} Fonte: dati pubblici di TradingView. Per i conti ufficiali fanno fede i documenti della società.</p>`;
        if (window.barre3D) barre3D(box);
    }

    // ------------------------------------------------------------ notizie e documenti
    function renderNotizie(t, d) {
        const box = $('appr-notizie'); if (!box) return; const sim = simbolo(t, d); if (!sim) { box.hidden = true; return; } box.hidden = false;
        const [borsa, tk] = sim.split(':'), usa = ['NASDAQ', 'NYSE', 'AMEX', 'NYSE ARCA', 'CBOE'].includes(borsa), cik = encodeURIComponent(tk.replace('.', '-'));
        const sec = (tipo, owner) => `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=${tipo}&dateb=&owner=${owner}&count=40`;
        const link = usa ? [['Bilanci annuali', sec('10-K', 'exclude')], ['Trimestrali', sec('10-Q', 'exclude')], ['Comunicati alla SEC', sec('8-K', 'exclude')], ['Acquisti e vendite dei dirigenti', sec('4', 'only')]]
            : [['Bilanci e presentazioni', 'https://www.google.com/search?q=' + encodeURIComponent(`${d.name} investor relations bilancio annuale`)], ['Operazioni dei dirigenti', 'https://www.google.com/search?q=' + encodeURIComponent(`${d.name} internal dealing`)]];
        box.innerHTML = `<div class="sch-titoletto">Notizie e documenti</div>
            <div class="appr-link">${link.map(([n, u]) => `<a class="sch-btn" href="${e(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>
            <p class="appr-nota">${usa ? 'I documenti si aprono sul registro ufficiale della SEC.' : 'Per le società europee non esiste ancora un registro unico: i link cercano i documenti sul sito della società.'}</p>
            <div class="appr-news" aria-label="Ultime notizie su ${e(d.name)}"></div>`;
        const n = box.querySelector('.appr-news');
        const carica = () => { const w = document.createElement('div'); w.className = 'tradingview-widget-container__widget'; const s = document.createElement('script'); s.async = true; s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-timeline.js';
            s.text = JSON.stringify({ feedMode: 'symbol', symbol: sim, isTransparent: true, displayMode: 'regular', width: '100%', height: 420, colorTheme: 'dark', locale: 'it' }); n.append(w, s); };
        if (!window.IntersectionObserver) return carica();
        const io = new IntersectionObserver(v => { if (v.some(z => z.isIntersecting)) { io.disconnect(); if (n.isConnected) carica(); } }, { rootMargin: '200px' }); io.observe(n);
    }
    window.renderApprofondimenti = (t, d) => { renderBilancio(t, d); renderNotizie(t, d); };

    // ------------------------------------------------------------ confronto
    const CC = ['var(--accent)', 'rgb(var(--c-info))', 'rgb(var(--c-su))'];
    let conf = []; try { conf = JSON.parse(localStorage.getItem('mm_confronto') || '[]').slice(0, 3); } catch (er) {}
    const salvaC = () => { try { localStorage.setItem('mm_confronto', JSON.stringify(conf)); } catch (er) {} };
    async function trova(q) {
        q = String(q || '').trim(); let k = q.toUpperCase(); if (!k) return null;
        if (typeof aliases !== 'undefined' && aliases[k]) k = aliases[k];
        if (db[k]) return [k, db[k]];
        const X = await caricaFvExt(), kx = chiaveAltro(X, k); if (kx) return [kx, X[kx]];
        const n = q.toLowerCase(), h = [...Object.entries(db), ...Object.entries(X)].find(([, d]) => String(d.name || '').toLowerCase().startsWith(n)); return h || null;
    }
    async function renderConfronto() {
        const box = $('confronto-corpo'); if (!box) return;
        const chip = conf.map((t, i) => `<span class="conf-chip"><i style="background:${CC[i]}"></i>${e(t)}<button type="button" data-togli="${e(t)}" aria-label="Togli ${e(t)}">×</button></span>`).join('');
        $('confronto-scelte').innerHTML = chip; $('confronto-form').hidden = conf.length >= 3;
        if (!conf.length) { box.innerHTML = `<p class="appr-nota">Aggiungi due o tre titoli per vederli affiancati. Per esempio: <button type="button" class="appr-testo" data-es="KO,PEP">Coca-Cola e PepsiCo</button> oppure <button type="button" class="appr-testo" data-es="ENI,TTE">Eni e TotalEnergies</button>.</p>`; return; }
        box.innerHTML = '<p class="appr-nota"><span class="candele" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>Carico i dati…</p>'; const quali = conf.join();
        const L = (await Promise.all(conf.map(async t => { const r = await trova(t); if (!r) return null; let B = null; try { B = await bilancio(simbolo(r[0], r[1])); } catch (er) {} return { t: r[0], d: r[1], B }; }))).filter(Boolean);
        if (quali !== conf.join()) return;
        const p = l => (l.B && l.B.x.close) || parseFloat(l.d.price), val = l => l.d.curr === 'GBp' ? ' p' : ' ' + l.d.curr, u = l => l.B && l.B.S[l.B.S.length - 1], m = (l, c) => { const r = u(l); return r && r.rev > 0 && r[c] != null && !(l.B.banca && c === 'fcf') ? pct(r[c] / r.rev * 100) : '—'; }, x = (l, c, f) => l.B ? f(l.B.x[c]) : '—';
        const gruppi = [['Valutazione', [['Prezzo', l => num(p(l), 2) + val(l)], ['Fair value, pavimento', l => l.d.fv == null ? '—' : num(l.d.fv, 2) + val(l)], ['Esito', l => { try { const v = fvVerdict(l.d, p(l)); return `<span style="color:${v.colore}">${e(maiusc(String(v.breve || v.titolo).toLowerCase()))}</span>`; } catch (er) { return '—'; } }],
            ['Prezzo / utili', l => x(l, 'price_earnings_ttm', num)], ['EV / EBITDA', l => x(l, 'enterprise_value_ebitda_ttm', num)], ['Prezzo / free cash flow', l => l.B && l.B.banca ? '—' : x(l, 'price_free_cash_flow_ttm', num)], ['Rendimento del dividendo', l => x(l, 'dividends_yield_current', v => v ? pct(v, 2) : 'nessuno')]]],
        ['Crescita e qualità', [['Ricavi, crescita annua', l => l.B ? pct(crescita(l.B.S, 'rev'), 1, true) : '—'], ['Utile per azione, crescita annua', l => l.B ? pct(crescita(l.B.S, 'eps'), 1, true) : '—'], ['Margine netto', l => m(l, 'utile')], ['Margine di free cash flow', l => m(l, 'fcf')], ['ROIC', l => x(l, 'return_on_invested_capital_fq', pct)], ['Debito netto / EBITDA', l => { const z = debEbitda(l.B); return z == null ? '—' : z < 0 ? 'cassa netta' : num(z); }]]],
        ['Andamento del titolo', [['Da inizio anno', l => x(l, 'Perf.YTD', v => pct(v, 1, true))], ['Un anno', l => x(l, 'Perf.Y', v => pct(v, 1, true))], ['Cinque anni', l => x(l, 'Perf.5Y', v => pct(v, 1, true))]]],
        ['Segnali e date', [['Ultimo segnale TBO', l => { const s = ((typeof tboData !== 'undefined' && tboData && tboData.segnali) || []).filter(r => !r.cat && (r.ext ? chiaveExt(r.tv, r.t) : r.t) === l.t).sort((a, b) => b.d.localeCompare(a.d))[0]; return s ? `${s.k === 'c' ? 'Compra' : "Chiusa all'80%"}, ${giorno(s.d)}` : 'nessuno di recente'; }], ['Prossima trimestrale', l => l.d.earn_next && l.d.earn_next >= isoL(new Date()) ? giorno(l.d.earn_next, { day: 'numeric', month: 'short', year: 'numeric' }) : '—']]]];
        // ricavi in base 100 dal primo anno in comune
        const conS = L.filter(l => l.B && l.B.S.length > 2); let graf = '';
        if (conS.length) {
            const da = Math.max(...conS.map(l => (l.B.S.find(r => r.rev > 0) || { a: 9999 }).a)), a = Math.max(...conS.map(l => u(l).a));
            const serie = conS.map(l => { const b = l.B.S.find(r => r.a === da); return { l, p: b && b.rev > 0 ? l.B.S.filter(r => r.a >= da && r.rev > 0).map(r => [r.a, r.rev / b.rev * 100]) : [] }; });
            const v = serie.flatMap(s => s.p.map(z => z[1])), hi = Math.max(...v), lo = Math.min(...v), X = z => (z - da) / (a - da || 1) * 1000, Y = z => 8 + (1 - (z - lo) / (hi - lo || 1)) * 164;
            if (a > da) graf = `<div class="sch-titoletto" style="margin-top:26px;">Ricavi a confronto, base 100 nel ${da}</div><svg class="appr-linee" viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="1000" y1="${Y(100)}" y2="${Y(100)}"/>${serie.map(s => `<polyline points="${s.p.map(z => X(z[0]).toFixed(1) + ',' + Y(z[1]).toFixed(1)).join(' ')}" style="stroke:${CC[L.indexOf(s.l)]}"/>`).join('')}</svg>
                <div class="bil-assi"><span>${da}</span><span>${a}</span></div><div class="appr-leg">${serie.map(s => `<span><i style="background:${CC[L.indexOf(s.l)]}"></i>${e(s.l.t)} <b>${s.p.length ? num(s.p[s.p.length - 1][1], 0) : '—'}</b></span>`).join('')}</div>`;
        }
        box.innerHTML = `<div class="screener-table-wrap" style="overflow-x:auto;"><table class="screener-table conf-tab n${L.length}"><thead><tr><th></th>${L.map(l => `<th><button type="button" class="appr-testo" data-apri="${e(l.t)}">${e(l.d.name)}</button></th>`).join('')}</tr></thead><tbody>
            ${gruppi.map(([g, r]) => `<tr class="conf-g"><td colspan="${L.length + 1}">${g}</td></tr>` + r.map(([n, f]) => `<tr><td>${n}</td>${L.map(l => `<td class="mono-font">${f(l)}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table></div>${graf}
            <p class="appr-nota">Crescita media annua sugli esercizi disponibili, fino a dieci anni. I multipli hanno senso soprattutto tra società dello stesso settore. È un confronto di dati, non una preferenza.</p>`;
    }
    async function aggiungi(q) {
        const er = $('confronto-err'); er.textContent = ''; const r = await trova(q);
        if (!r) { er.textContent = `Non trovo "${q}". Prova con il ticker, per esempio AAPL o ENEL.`; return false; }
        if (!conf.includes(r[0])) conf = conf.concat(r[0]).slice(-3); salvaC(); renderConfronto(); return true;
    }

    // ------------------------------------------------------------ agenda
    let macro = null, trim = {}, agF = 'tutto', agSett = 0, agPronta = false;
    try { agF = localStorage.getItem('mm_agenda') || 'tutto'; } catch (er) {}
    async function preparaAgenda() {
        if (agPronta) return; agPronta = true;
        macro = ((await fetchJson('calendario_macro.json')) || {}).eventi || [];
        renderAgenda();
        // trimestrali del portafoglio e dei preferiti: data fresca, anche per i titoli fuori dal mio elenco
        const S = {}; ((portfolioData && portfolioData.positions) || []).filter(p => p.type === 'stock').forEach(p => { S[p.exchange + ':' + p.ticker] = { t: p.ticker, n: p.name, mio: true }; });
        watchlist.forEach(t => { const d = db[t], s = d && simbolo(t, d); if (s) S[s] = { ...(S[s] || { t, n: d.name }), pref: true }; });
        try { const r = await scan(Object.keys(S), ['earnings_release_next_date']); for (const [s, x] of Object.entries(r)) if (x.earnings_release_next_date) trim[s] = { ...S[s], d: isoL(new Date(x.earnings_release_next_date * 1000)) }; } catch (er) {}
        renderAgenda();
        try { await caricaCalDiv(); for (let i = 0; i < 40 && !calDiv; i++) await new Promise(ok => setTimeout(ok, 300)); } catch (er) {}
        renderAgenda();
    }
    function eventiAgenda() {
        const E = [], oggi = isoL(new Date()), visti = new Set();
        (macro || []).forEach(x => E.push({ d: x.d, ora: x.ora, tipo: x.tipo, n: x.n, s: x.nota, macro: true }));
        Object.values(trim).forEach(x => { visti.add(x.t); E.push({ d: x.d, tipo: 'trim', n: x.n, s: 'risultati trimestrali', t: x.t, mio: x.mio, pref: x.pref }); });
        Object.entries(db).forEach(([t, d]) => { if (d.earn_next && !d.ext && !visti.has(t)) E.push({ d: d.earn_next, tipo: 'trim', n: d.name, s: 'risultati trimestrali', t, pref: watchlist.includes(t), peso: 1 }); });
        ((typeof calDiv !== 'undefined' && calDiv && calDiv.ev) || []).forEach(x => {
            const imp = dUsd(inEuro() ? (x.curr === 'EUR' ? x.amt : x.usd / calDiv.fx) : x.usd), b = { n: x.n || x.t, t: x.apri ? x.t : null, mio: true, stima: x.stima };
            if (x.cedola) { E.push({ ...b, d: x.date || x.pay, tipo: 'ced', s: `cedola, ${imp} lordi` }); return; }
            if (x.ex) E.push({ ...b, d: x.ex, tipo: 'div', s: `stacco del dividendo, ${imp} lordi` });
            if (x.pay) E.push({ ...b, d: x.pay, tipo: 'div', s: `pagamento del dividendo, ${imp} lordi` });
        });
        const ord = { chiusa: 0, bc: 1, dato: 2, trim: 3, div: 4, ced: 5 };
        return E.filter(x => x.d >= oggi && (agF === 'tutto' || (agF === 'mio' && (x.mio || x.tipo === 'chiusa')) || (agF === 'pref' && (x.pref || x.tipo === 'chiusa')) || (agF === 'macro' && x.macro)))
            .sort((a, b) => a.d.localeCompare(b.d) || (b.mio ? 1 : 0) - (a.mio ? 1 : 0) || ord[a.tipo] - ord[b.tipo] || String(a.n).localeCompare(b.n));
    }
    const TIPI = { chiusa: 'Chiusura', bc: 'Banche centrali', dato: 'Dato macro', trim: 'Trimestrale', div: 'Dividendo', ced: 'Cedola' };
    const rigaA = x => `<div class="ag-riga t-${x.tipo}"${x.t ? ` role="button" tabindex="0" data-apri="${e(x.t)}"` : ''}><span class="ag-tipo">${TIPI[x.tipo]}</span><div><b>${e(x.n)}</b>${x.mio && agF !== 'mio' ? '<span class="ag-mio">in portafoglio</span>' : ''}<div>${x.ora ? `ore ${x.ora}${x.s ? ', ' : ''}` : ''}${e(x.s || '')}${x.stima ? ' (stima)' : ''}</div></div></div>`;
    function renderAgenda() {
        const box = $('agenda-corpo'); if (!box || !macro) return;
        const lun = new Date(); lun.setHours(12, 0, 0, 0); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7) + agSett * 7 + ([0, 6].includes(new Date().getDay()) ? 7 : 0));
        const dom = new Date(lun); dom.setDate(dom.getDate() + 6); const a = isoL(lun), b = isoL(dom), E = eventiAgenda(), W = E.filter(x => x.d >= a && x.d <= b), poi = E.filter(x => x.d > b && !x.peso).slice(0, 5);
        const giorni = [...new Set(W.map(x => x.d))], oggi = isoL(new Date());
        box.innerHTML = `<div class="ag-testa">${seg('agenda-filtro', [['tutto', 'Tutto'], ['mio', 'Il mio portafoglio'], ['pref', 'I tuoi preferiti'], ['macro', 'Macro']], agF, 'Cosa mostrare')}
                <div class="ag-nav"><button type="button" class="cal-nav" data-sett="-1" ${agSett <= 0 ? 'disabled' : ''} aria-label="Settimana precedente">‹</button><span>${giorno(a)} – ${giorno(b)}</span><button type="button" class="cal-nav" data-sett="1" ${agSett >= 26 ? 'disabled' : ''} aria-label="Settimana successiva">›</button></div></div>
            ${giorni.map(g => { const v = W.filter(x => x.d === g); return `<section class="ag-giorno${g === oggi ? ' oggi' : ''}"><h3>${g === oggi ? 'Oggi, ' : ''}${giorno(g, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${v.slice(0, 7).map(rigaA).join('')}${v.length > 7 ? `<details class="ag-altri"><summary>Altri ${v.length - 7}</summary>${v.slice(7).map(rigaA).join('')}</details>` : ''}</section>`; }).join('')
                || `<p class="appr-nota">${agF === 'pref' && !watchlist.length ? 'Non hai ancora titoli preferiti: aggiungili dalla scheda di un titolo.' : 'Niente in questa settimana.'}</p>`}
            ${poi.length ? `<details class="ag-poi"${W.length < 3 ? ' open' : ''}><summary>Più avanti</summary>${poi.map(x => `<div class="ag-dopo"><span>${giorno(x.d, { weekday: 'short', day: 'numeric', month: 'short' })}</span>${rigaA(x)}</div>`).join('')}</details>` : ''}
            <p class="appr-nota">Ora italiana. Le date delle trimestrali possono cambiare; quelle macro vengono dai calendari ufficiali di BCE, Federal Reserve e Bureau of Labor Statistics.</p>`;
    }

    // ------------------------------------------------------------ tassi e obbligazioni
    let T = null; const vivi = {}; const SCAD = [2, 5, 10, 30], PAESI = [['IT', 'Italia', 'var(--accent)'], ['DE', 'Germania', 'rgb(var(--c-info))'], ['US', 'Stati Uniti', 'rgb(var(--c-su))']];
    async function caricaTassi() {
        const box = $('tassi-corpo'); if (!box || T) return; T = (await fetchJson('tassi.json')) || {}; renderTassi();
        await Promise.all(PAESI.flatMap(([p]) => SCAD.map(s => fetch(`https://scanner.tradingview.com/symbol?symbol=TVC:${p}${String(s).padStart(2, '0')}Y&fields=close,change_abs&no_404=true`, { signal: AbortSignal.timeout(9000) }).then(r => r.json()).then(j => { if (j && j.close != null) vivi[p + s] = j; }).catch(() => {}))));
        if (!vivi.US10 && T.usa) T.usa.curva.forEach(([s, v]) => { if (SCAD.includes(s)) vivi['US' + s] = { close: v }; });
        renderTassi();
    }
    function linea(serie, unita, base) {
        const v = serie.flatMap(s => s.p.map(z => z[1])); if (!v.length) return ''; let hi = Math.max(...v), lo = Math.min(...v); if (base === 0) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
        const n = Math.max(...serie.map(s => s.p.length)), X = (i, l) => (i + n - l) / (n - 1 || 1) * 1000, Y = z => 8 + (1 - (z - lo) / (hi - lo || 1)) * 184;
        const P = serie.reduce((a, s) => s.p.length > a.length ? s.p : a, []), m = iso => new Date(iso + '-15').toLocaleDateString('it-IT', { month: 'short', year: 'numeric' });
        return `<svg class="appr-linee alta" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">${base === 0 && lo < 0 ? `<line x1="0" x2="1000" y1="${Y(0)}" y2="${Y(0)}"/>` : ''}${serie.map(s => `<polyline points="${s.p.map((z, i) => X(i, s.p.length).toFixed(1) + ',' + Y(z[1]).toFixed(1)).join(' ')}" style="stroke:${s.c}"/>`).join('')}</svg>
            <div class="bil-assi"><span>${m(P[0][0])}</span><span>minimo ${num(lo, unita ? 1 : 0)}${unita}, massimo ${num(hi, unita ? 1 : 0)}${unita}</span><span>${m(P[P.length - 1][0])}</span></div>`;
    }
    function renderTassi() {
        const box = $('tassi-corpo'); if (!box) return; const ul = s => s && s.length ? s[s.length - 1] : null, c = k => vivi[k] && vivi[k].close;
        const spr = c('IT10') && c('DE10') ? Math.round((c('IT10') - c('DE10')) * 100) : null, sprV = spr != null && vivi.IT10.change_abs != null ? Math.round((vivi.IT10.change_abs - vivi.DE10.change_abs) * 100) : null;
        const dep = ul(T.bce_depositi), mese = d => d ? new Date(d[0] + '-15').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }) : '', K = (l, v, s) => `<div><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
        const de = Object.fromEntries(T.de10 || []), storia = (T.it10 || []).filter(z => de[z[0]] != null).map(z => [z[0], Math.round((z[1] - de[z[0]]) * 100)]).slice(-180);
        const tutti = PAESI.flatMap(([p]) => SCAD.map(s => c(p + s))).filter(z => z != null), hi = Math.max(...tutti), lo = Math.min(...tutti), Y = z => 14 + (1 - (z - lo) / (hi - lo || 1)) * 150, X = i => 60 + i * 293;
        box.innerHTML = `<div class="mini-kpi">${K('<span data-gl="spread">Spread BTP-Bund</span>', spr == null ? '—' : spr + ' punti', sprV == null ? 'decennali' : sprV === 0 ? "invariato nell'ultima seduta" : `${sprV > 0 ? '+' : '−'}${Math.abs(sprV)} nell'ultima seduta`)}${K('BTP a 10 anni', c('IT10') ? num(c('IT10'), 2) + '%' : '—', 'rendimento lordo')}
                ${K('Tasso della BCE', dep ? num(dep[1], 2) + '%' : '—', dep ? 'sui depositi, dal ' + giorno(dep[0], { day: 'numeric', month: 'long', year: 'numeric' }) : '')}${K('Tasso della Fed', T.fed ? `${num(T.fed.da, 2)}–${num(T.fed.a, 2)}%` : '—', 'intervallo obiettivo')}
                ${K('Inflazione in Italia', ul(T.infl_it) ? num(ul(T.infl_it)[1]) + '%' : '—', mese(ul(T.infl_it)))}${K('Inflazione area euro', ul(T.infl_eu) ? num(ul(T.infl_eu)[1]) + '%' : '—', mese(ul(T.infl_eu)))}</div>
            ${tutti.length > 3 ? `<div class="appr-due"><div><div class="sch-titoletto"><span data-gl="curva">Curva dei rendimenti</span></div><svg class="appr-curva" viewBox="0 0 1000 200" role="img" aria-label="Rendimenti a 2, 5, 10 e 30 anni">${SCAD.map((s, i) => `<text x="${X(i)}" y="196" text-anchor="middle">${s} anni</text>`).join('')}${PAESI.map(([p, , col]) => { const q = SCAD.map((s, i) => [X(i), c(p + s)]).filter(z => z[1] != null); return `<polyline points="${q.map(z => z[0] + ',' + Y(z[1]).toFixed(1)).join(' ')}" style="stroke:${col}"/>${q.map(z => `<circle cx="${z[0]}" cy="${Y(z[1]).toFixed(1)}" r="5" style="fill:${col}"/>`).join('')}`; }).join('')}</svg>
                <table class="appr-mini"><tr><th></th>${SCAD.map(s => `<th>${s} anni</th>`).join('')}</tr>${PAESI.map(([p, n, col]) => `<tr><td><i style="background:${col}"></i>${n}</td>${SCAD.map(s => `<td>${c(p + s) == null ? '—' : num(c(p + s), 2) + '%'}</td>`).join('')}</tr>`).join('')}</table></div>
                <div><div class="sch-titoletto">Spread BTP-Bund, media mensile</div>${storia.length > 5 ? linea([{ p: storia, c: 'var(--accent)' }], '') : ''}</div></div>` : ''}
            <div class="sch-titoletto" style="margin-top:28px;">Inflazione negli ultimi dieci anni</div>
            ${T.infl_it ? linea([{ p: T.infl_it, c: 'var(--accent)' }, { p: T.infl_eu || [], c: 'rgb(var(--c-info))' }, { p: T.infl_us || [], c: 'rgb(var(--c-su))' }].filter(s => s.p.length), '%', 0) : ''}<div class="appr-leg"><span><i style="background:var(--accent)"></i>Italia</span><span><i style="background:rgb(var(--c-info))"></i>Area euro</span><span><i style="background:rgb(var(--c-su))"></i>Stati Uniti</span></div>
            <p class="appr-nota">Fonti: BCE, Federal Reserve di New York, Tesoro e Bureau of Labor Statistics degli Stati Uniti. I rendimenti di oggi vengono da TradingView, con ritardo.</p>`;
    }
    // rendimento a scadenza di un titolo a cedola fissa semestrale; netto: imposta su cedole e sull'eventuale guadagno a scadenza
    function obbligazione({ prezzo, cedola, anni, freq, tassa }) {
        const n = Math.max(1, Math.ceil(anni * freq - 1e-9)), primo = anni * freq - (n - 1), rateo = cedola / freq * (1 - primo), C = cedola / freq, t = i => (primo + i) / freq, tel = prezzo + rateo;
        const van = (y, k, cap) => { let s = 0; for (let i = 0; i < n; i++) s += (C * k + (i === n - 1 ? cap : 0)) / Math.pow(1 + y, t(i)); return s; };
        const tir = (k, cap) => { let a = -0.9, b = 2; for (let i = 0; i < 90; i++) { const m = (a + b) / 2; van(m, k, cap) > tel ? a = m : b = m; } return (a + b) / 2; };
        const y = tir(1, 100), yn = tir(1 - tassa, 100 - Math.max(0, 100 - prezzo) * tassa); let D = 0; for (let i = 0; i < n; i++) D += t(i) * (C + (i === n - 1 ? 100 : 0)) / Math.pow(1 + y, t(i)); D /= tel;
        return { y: y * 100, yn: yn * 100, rateo, dur: D, su: (van(y + 0.01, 1, 100) / tel - 1) * 100, giu: (van(y - 0.01, 1, 100) / tel - 1) * 100 };
    }
    window._obbligazione = obbligazione;
    function calcolaBtp() {
        const v = id => parseFloat(String($(id).value).replace(',', '.')), sc = $('btp-scad').value, anni = (new Date(sc + 'T12:00:00') - new Date()) / 31556952000, out = $('btp-esito'), prezzo = v('btp-prezzo'), cedola = v('btp-cedola'), cap = v('btp-cap');
        if (!(prezzo > 0 && prezzo < 400) || !(cedola >= 0 && cedola < 30) || !(anni > 0.05 && anni < 101)) { out.innerHTML = '<p class="appr-nota">Controlla i dati: prezzo sopra zero, cedola in percentuale e una scadenza futura.</p>'; return; }
        const stato = $('btp-tipo').value === 'stato', r = obbligazione({ prezzo, cedola, anni, freq: +$('btp-freq').value, tassa: stato ? 0.125 : 0.26 }), K = (l, x, s) => `<div><div class="l">${l}</div><div class="v">${x}</div><div class="s">${s}</div></div>`;
        const costo = cap > 0 ? cap * (prezzo + r.rateo) / 100 : null;
        out.innerHTML = `<div class="mini-kpi">${K('Rendimento lordo', num(r.y, 2) + '%', "l'anno, tenendolo fino a scadenza")}${K('Rendimento netto', num(r.yn, 2) + '%', `imposta del ${stato ? '12,5' : '26'}%`)}${K('<span data-gl="duration">Duration</span>', num(r.dur, 1) + ' anni', 'sensibilità ai tassi')}
            ${K('Se i tassi salgono di 1 punto', pct(r.su, 1, true), 'variazione stimata del valore')}${K('Se i tassi scendono di 1 punto', pct(r.giu, 1, true), 'variazione stimata del valore')}${costo ? K('Quanto si paga', num(costo, 0) + ' €', `rateo compreso (${num(r.rateo, 2)} ogni 100)`) : ''}</div>`;
    }

    // ------------------------------------------------------------ ETF dei piani di accumulo
    const SUFF = { PA: 'EURONEXT', AS: 'EURONEXT', BR: 'EURONEXT', MI: 'MIL', DE: 'XETR', L: 'LSE' }, SETT = { technology: 'Tecnologia', healthcare: 'Salute', financial_services: 'Finanza', industrials: 'Industria', basic_materials: 'Materiali', energy: 'Energia', utilities: 'Utility', consumer_cyclical: 'Consumi discrezionali', consumer_defensive: 'Beni di prima necessità', communication_services: 'Comunicazione', realestate: 'Immobiliare' };
    async function renderEtf() {
        const box = $('etf-corpo'); if (!box || box.dataset.ok) return; box.dataset.ok = 1; const E = ((await fetchJson('etf.json')) || {}).fondi || {}, st = pacPiani().flatMap(p => p.strumenti || []).filter(s => E[s.isin]);
        if (!st.length) { box.innerHTML = '<p class="appr-nota">Composizione non disponibile ora.</p>'; delete box.dataset.ok; return; }
        const pos = (portfolioData && portfolioData.positions) || [], mio = sy => { const m = String(sy).match(/^(.+)\.([A-Z]+)$/), b = (m && SUFF[m[2]] ? m[1] : String(sy)).replace('-', '.'), bor = m && SUFF[m[2]]; if (m && !bor) return null; return pos.find(p => p.ticker === b && (bor ? p.exchange === bor : ['NASDAQ', 'NYSE', 'AMEX'].includes(p.exchange))); };
        const peso = s => s.valore != null ? s.valore : (s.quote || 0) * (s.prezzo || 0), tot = st.reduce((a, s) => a + (peso(s) || s.rata || 0), 0), W = s => (peso(s) || s.rata || 0) / tot, agg = {}, doppi = {}, wAz = st.reduce((a, s) => a + (Object.keys(E[s.isin].settori || {}).length ? W(s) : 0), 0) || 1;
        st.forEach(s => { Object.entries(E[s.isin].settori || {}).forEach(([k, v]) => agg[k] = (agg[k] || 0) + v * W(s) / wAz); E[s.isin].titoli.forEach(([k, n, p]) => { if (mio(k)) (doppi[k] = doppi[k] || { n, d: [] }).d.push(`${p.toLocaleString('it-IT')}% di ${s.nome}`); }); });
        const conT = st.filter(s => E[s.isin].ter != null), tw = conT.reduce((a, s) => a + W(s), 0), ter = conT.reduce((a, s) => a + E[s.isin].ter * W(s), 0) / (tw || 1), sett = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = sett.length ? sett[0][1] : 1;
        box.innerHTML = `<div class="mini-kpi"><div><div class="l"><span data-gl="ter">Costo medio annuo</span></div><div class="v">${num(ter, 2)}%</div><div class="s">pesato sul valore investito</div></div><div><div class="l">Anche nel mio portafoglio</div><div class="v">${Object.keys(doppi).length}</div><div class="s">società tra i primi dieci titoli dei fondi</div></div></div>
            ${Object.keys(doppi).length ? `<p class="etf-doppi">${Object.values(doppi).map(x => `<b>${e(x.n)}</b>: ${e(x.d.join(', '))}`).join('<br>')}</p>` : ''}
            <div class="sch-titoletto" style="margin-top:22px;">Settori, tutti i fondi azionari insieme</div>${sett.map(([k, v]) => `<div class="etf-b"><span>${SETT[k] || k}</span><div><i style="width:${(v / mx * 100).toFixed(1)}%"></i></div><b>${pct(v)}</b></div>`).join('')}
            <div class="sch-titoletto" style="margin-top:26px;">Fondo per fondo</div>${st.map(s => { const x = E[s.isin]; return `<details class="etf-f"><summary><span><b>${e(s.nome)}</b><small>${e(s.tipo || '')}</small></span><span>${x.ter == null ? '—' : num(x.ter, 2) + '%'}</span></summary>${x.titoli.map(([k, n, p]) => `<div class="etf-t${mio(k) ? ' mio' : ''}"><span>${e(n)}</span><b>${pct(p)}</b></div>`).join('')}<p class="appr-nota">ISIN ${e(s.isin)}. I primi ${x.titoli.length} pesano il ${pct(x.titoli.reduce((a, z) => a + z[2], 0), 0)} del fondo.</p></details>`; }).join('')}
            <p class="appr-nota">Costi e composizione da Yahoo Finance, aggiornati ogni sabato. Il costo ufficiale è quello scritto nel documento informativo (KID). La sovrapposizione guarda solo i primi dieci titoli di ogni fondo, quindi quella reale può essere più alta.</p>`;
    }

    // ------------------------------------------------------------ avvio
    document.addEventListener('click', ev => {
        const q = s => ev.target.closest(s); let b;
        if ((b = q('[data-confronta]'))) { const d = document.getElementById('cassetto'); if (d && d.open) d.close(); aggiungi(b.dataset.confronta).then(() => setTimeout(() => $('confronto').scrollIntoView(), 80)); }
        else if ((b = q('[data-togli]'))) { conf = conf.filter(t => t !== b.dataset.togli); salvaC(); renderConfronto(); }
        else if ((b = q('[data-es]'))) { conf = b.dataset.es.split(','); salvaC(); renderConfronto(); }
        else if ((b = q('#confronto [data-apri], #agenda [data-apri]'))) apriTitolo(b.dataset.apri);
        else if ((b = q('[data-sett]'))) { agSett = Math.max(0, agSett + +b.dataset.sett); renderAgenda(); }
        else if ((b = q('#agenda-filtro button'))) { agF = b.dataset.v; agSett = 0; try { localStorage.setItem('mm_agenda', agF); } catch (er) {} renderAgenda(); }
    });
    document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.ag-riga[data-apri]')) { ev.preventDefault(); apriTitolo(ev.target.dataset.apri); } });
    window.avviaApprofondimenti = function () {
        const f = $('confronto-form'); if (f) f.addEventListener('submit', async ev => { ev.preventDefault(); const i = $('confronto-input'); if (i.value.trim() && await aggiungi(i.value)) i.value = ''; });
        const bt = $('btp-form'); if (bt) { const s = $('btp-scad'); if (!s.value) { const d = new Date(); d.setFullYear(d.getFullYear() + 10); s.value = isoL(d); } bt.addEventListener('submit', ev => { ev.preventDefault(); calcolaBtp(); }); bt.addEventListener('input', calcolaBtp); calcolaBtp(); }
        const etf = $('etf-box'); if (etf) { etf.addEventListener('toggle', () => { if (etf.open) renderEtf(); }); }
        allaVista('agenda', preparaAgenda); allaVista('confronto', renderConfronto); allaVista('tassi', caricaTassi);
    };
})();
