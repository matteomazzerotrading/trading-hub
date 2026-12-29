// =============================================================================
// Trading Hub, tema 2026: viste, ricerca rapida, home "Oggi" e animazioni.
// Si appoggia alle funzioni e ai dati della pagina (db, portfolioData, perfPoints, tboData, ...),
// caricata dopo lo script principale.
// =============================================================================
(function () {
    'use strict';
    const $ = (s, r) => (r || document).querySelector(s);
    const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
    const calmo = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tatto = () => window.matchMedia('(hover: none)').matches;
    const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (x, d = 2) => Number(x).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
    const pcs = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
    const ease = t => 1 - Math.pow(1 - t, 4);
    const giorno = (d, o) => d.toLocaleDateString('it-IT', o || { day: 'numeric', month: 'long' });
    const dataIso = s => new Date(s + 'T12:00:00');
    const maiusc = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

    // ---------------------------------------------------------------- profondità: sfondo e luce sulle card
    let mx = 0, my = 0, rafSf = 0;
    window.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const card = e.target.closest && e.target.closest('.card');
        if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--px', (e.clientX - r.left) + 'px'); card.style.setProperty('--py', (e.clientY - r.top) + 'px'); }
        if (calmo()) return;
        mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
        if (!rafSf) rafSf = requestAnimationFrame(() => { rafSf = 0; const s = document.documentElement.style; s.setProperty('--mx', mx.toFixed(3)); s.setProperty('--my', my.toFixed(3)); });
    }, { passive: true });
    // inclinazione leggera per le superfici in primo piano
    document.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch' || calmo()) return;
        const el = e.target.closest && e.target.closest('.inclina'); if (!el) return;
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('attivo'); el.style.setProperty('--ry', (x * 3).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-y * 2.5).toFixed(2) + 'deg');
    }, { passive: true });
    document.addEventListener('pointerout', e => {
        const el = e.target.closest && e.target.closest('.inclina'); if (!el || el.contains(e.relatedTarget)) return;
        el.classList.remove('attivo'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });

    // ---------------------------------------------------------------- viste
    const VISTE = {
        oggi:        { sez: ['oggi-home', 'agenda', 'editoriale', 'oggi-strumenti', 'strumenti', 'faq'] },
        analizza:    { sez: ['fv-section'], titolo: 'Analizza un titolo', testo: "Fair value, cosa sta scontando il prezzo e com'è andato il mio modello, per oltre 2.400 società americane ed europee.", unica: true },
        mercato:     { sez: ['mappa', 'screener', 'confronto', 'tassi', 'pattern', 'news', 'total-watchlist'], titolo: 'Il mercato', testo: "Dov'è caro e dov'è conveniente: la mappa per settore, lo screener, il confronto tra titoli, i tassi e le notizie del giorno." },
        segnali:     { sez: ['tbo', 'momentum', 'indicatore'], titolo: 'I segnali', testo: 'I segnali della mia TBO Strategy su oltre 2.400 titoli e la Classifica Momentum settimanale, con i test sui dati e i loro limiti.' },
        laboratorio: { sez: ['laboratorio'], titolo: 'Il Laboratorio', testo: 'Il mio modello messo alla prova sui dati, le aspettative scontate nei prezzi e il radar delle convergenze.', unica: true },
        portafoglio: { sez: ['portfolio', 'myportfolio', 'i-miei-dati'], titolo: 'Il mio portafoglio', testo: 'Ogni posizione, ogni operazione e ogni dividendo, con soldi veri. Più lo spazio per simulare il tuo.', unica: true },
    };
    const vistaDi = {};
    // ogni vista mostra le sue sezioni nell'ordine scelto qui, a meno che il visitatore non abbia un suo ordine (Personalizza)
    let ordineProprio = false; try { ordineProprio = !!localStorage.getItem('mm_layout'); } catch (e) {}
    if (!ordineProprio) for (const c of Object.values(VISTE)) {
        const els = c.sez.map(id => document.getElementById(id)).filter(Boolean); if (els.length < 2) continue;
        const primo = els.reduce((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? b : a));
        const segno = document.createComment(''); primo.parentNode.insertBefore(segno, primo);
        els.forEach(el => segno.parentNode.insertBefore(el, segno)); segno.remove();
    }
    for (const [v, c] of Object.entries(VISTE)) {
        c.sez.forEach((id, i) => {
            const el = document.getElementById(id); if (!el) return;
            el.dataset.vista = v; vistaDi[id] = v;
            if (i === 0 && c.unica) el.classList.add('senza-titolo');
        });
        if (c.titolo) {
            // il titolo della vista va prima della sua sezione che viene prima nella pagina
            const els = c.sez.map(id => document.getElementById(id)).filter(Boolean); if (!els.length) continue;
            const primo = els.reduce((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? b : a));
            const t = document.createElement('div'); t.className = 'vista-testa'; t.dataset.vista = v;
            t.innerHTML = `<h1>${escH(c.titolo)}</h1><p>${escH(c.testo)}</p>`;
            primo.parentNode.insertBefore(t, primo);
        }
    }
    // contenitori che diventano piatti: il contenuto sta sulla griglia della pagina
    ['#fv-section > .card', '#screener > .card', '#laboratorio > .card', '#pattern > .card', '#faq > .card', '#tbo-segnali', '#tbo-stats', '#mom-classifica', '#indicatore > .card']
        .forEach(q => $$(q).forEach(el => el.classList.add('piatta')));
    const st = document.createElement('style');
    st.textContent = '.senza-titolo > .section-header .section-title { display: none; } .senza-titolo > .section-header { border-bottom: 0; padding-bottom: 0; margin-bottom: 18px; }';
    document.head.appendChild(st);

    let vistaOra = null;
    function applica(v) {
        vistaOra = v; document.body.dataset.vista = v;
        $$('[data-vista]').forEach(el => el.classList.toggle('vista-on', el.dataset.vista === v));
        const vis = $$('.container.vista-on').filter(el => !el.classList.contains('sez-nascosta') && getComputedStyle(el).display !== 'none');
        $$('.container.primo-in-vista').forEach(el => el.classList.remove('primo-in-vista'));
        if (vis[0]) vis[0].classList.add('primo-in-vista');
        $$('[data-v]').forEach(a => { const on = a.dataset.v === v; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        muoviIndicatore();
        requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
        if (v === 'portafoglio') requestAnimationFrame(() => { pillPeriodo(); disegnaOggi(); });
        requestAnimationFrame(() => { try { aggiornaIndice(); } catch (e) {} });
    }
    function mostra(v, o = {}) {
        if (!VISTE[v]) v = 'oggi';
        const vai = () => { if (o.el) { if (o.el.tagName === 'DETAILS') o.el.open = true; scrollTo(0, Math.max(0, o.el.getBoundingClientRect().top + scrollY - 84)); } else if (!o.resta) scrollTo(0, typeof window.posizioneVista === 'function' ? window.posizioneVista(v) : 0); };
        if (v === vistaOra) { if (window.REGIA) REGIA.annulla(); vai(); return; }
        const cambia = () => { if (vistaOra !== v) { applica(v); vai(); } };
        if (o.subito || calmo() || !vistaOra) { cambia(); return; }
        if (window.REGIA && REGIA.vai(v, cambia, { fermo: !!o.el })) return;
        const R = document.documentElement; R.classList.add('vista-cambia'); clearTimeout(mostra.t); mostra.t = setTimeout(() => R.classList.remove('vista-cambia'), 900);
        if (document.startViewTransition) { document.startViewTransition(cambia); return; }
        cambia();
        $$('.vista-on').forEach(el => { el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); });
    }
    window.mostraVista = mostra;
    // dove porta un indirizzo: una vista (#mercato) oppure un elemento dentro una vista (#tbo, #diario-box)
    function daHash(subito) {
        const h = decodeURIComponent(location.hash.slice(1));
        if (!h) return mostra('oggi', { subito });
        if (h.startsWith('og-')) return;
        // link condiviso dell'indice: portafoglio e scheda di MM 40, appena i dati ci sono
        if (h === 'mm40') {
            mostra('portafoglio', { subito });
            let n = 0; const t = setInterval(() => { const S = window.serieMM && window.serieMM(); if ((S && S.length > 2) || ++n > 60) { clearInterval(t); if (S && S.length > 2 && window.apriSchedaMM) { history.replaceState(null, '', '#portafoglio'); window.apriSchedaMM(); } } }, 250);
            return;
        }
        if (VISTE[h] && !document.getElementById(h)) return mostra(h, { subito });
        const el = document.getElementById(h);
        const sez = el && el.closest('[data-vista]');
        const dt = el && el.closest('details.sez'); if (dt) dt.open = true;
        if (sez) { const primo = VISTE[sez.dataset.vista].sez[0] === sez.id && el === sez; return mostra(sez.dataset.vista, { subito, el: primo ? null : el }); }
        if (VISTE[h]) return mostra(h, { subito });
        mostra(vistaOra || 'oggi', { subito, resta: true });
    }
    window.addEventListener('hashchange', () => daHash(false));
    // lo script della pagina porta spesso a una sezione con scrollIntoView: prima si apre la sua vista
    const scorriOrig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (o) {
        const sez = this.closest && this.closest('[data-vista]');
        if (sez && sez.dataset.vista !== vistaOra) { if (window.REGIA) REGIA.ferma(); applica(sez.dataset.vista); history.replaceState(null, '', '#' + sez.dataset.vista); }
        // la sezione principale di una vista si mostra dall'inizio, con il titolo della vista
        if (sez && this === sez && VISTE[sez.dataset.vista].unica) { scrollTo(0, 0); return; }
        return scorriOrig.call(this, o);
    };
    daHash(true);

    // indicatore che scivola sotto la voce attiva
    function muoviIndicatore() {
        const ind = $('.nav-ind'), a = $('.nav-links .nav-link.active');
        if (!ind) return;
        if (!a || !a.offsetParent) { ind.style.opacity = '0'; return; }
        ind.style.left = a.offsetLeft + 'px'; ind.style.width = a.offsetWidth + 'px'; ind.style.opacity = '1';
    }
    window.addEventListener('resize', muoviIndicatore);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { muoviIndicatore(); pillPeriodo(); });

    // ---------------------------------------------------------------- ricerca rapida (Ctrl K, /)
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    $$('.nav-cerca kbd').forEach(k => k.textContent = mac ? '⌘ K' : 'Ctrl K');
    const box = document.createElement('div');
    box.className = 'cmdk'; box.id = 'cmdk';
    box.innerHTML = `<div class="cmdk-sfondo" data-chiudi></div>
        <div class="cmdk-box" role="dialog" aria-modal="true" aria-label="Cerca un titolo o una sezione">
          <div class="cmdk-campo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
            <label for="cmdk-in" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Cerca</label>
            <input id="cmdk-in" type="search" autocomplete="off" spellcheck="false" placeholder="Cerca un titolo o una sezione: Eni, ASML, mappa…" role="combobox" aria-expanded="true" aria-controls="cmdk-lista">
            <kbd>Esc</kbd>
          </div>
          <ul class="cmdk-lista" id="cmdk-lista" role="listbox"></ul>
          <div class="cmdk-piede"><span>↑ ↓ per scegliere</span><span>Invio per aprire</span></div>
        </div>`;
    document.body.appendChild(box);
    const inp = $('#cmdk-in'), lista = $('#cmdk-lista');
    let voci = [], sel = 0, prima = null;
    const NOMI_VISTE = { oggi: 'Oggi', analizza: 'Analizza un titolo', mercato: 'Mercato: mappa, screener, pattern', segnali: 'Segnali TBO e Classifica Momentum', laboratorio: 'Laboratorio', portafoglio: 'Il mio portafoglio' };
    const SCORCIATOIE = [['agenda', 'Agenda della settimana'], ['confronto', 'Confronta i titoli'], ['tassi', 'Tassi e obbligazioni'], ['mappa', 'Mappa del mercato'], ['screener', 'Screener'], ['pattern', 'Pattern scanner'], ['momentum', 'Classifica Momentum'], ['diario-box', 'Diario delle mie operazioni'], ['myportfolio', 'Simula il tuo portafoglio'], ['total-watchlist', 'La tua watchlist'], ['faq', 'Glossario e metodo']];
    function catalogo() {
        const out = [];
        try { for (const t of Object.keys(db || {})) { const d = db[t]; if (d && !d.ext) out.push({ t, n: d.name || t, d, ext: false }); } } catch (e) {}
        try { if (typeof fvExtDati !== 'undefined' && fvExtDati) for (const [k, d] of Object.entries(fvExtDati)) out.push({ t: k, n: d.name || k, d, ext: true }); } catch (e) {}
        return out;
    }
    function verdettoBreve(d) {
        try { const v = fvVerdict(d, d.price); if (!v || v.key === 'na') return ''; return `<span class="vd" style="color:${v.colore}">${escH(maiusc(String(v.breve).toLowerCase()))}</span>`; } catch (e) { return ''; }
    }
    function cerca(q) {
        q = q.trim(); const Q = q.toUpperCase(), ql = q.toLowerCase();
        const out = [];
        if (!q) {
            out.push({ g: 'Vai a' });
            Object.entries(NOMI_VISTE).forEach(([v, n]) => out.push({ tipo: 'v', v, n }));
            return out;
        }
        const ris = [];
        for (const c of catalogo()) {
            const T = c.t.toUpperCase(), base = T.split('.')[0], nome = String(c.n).toLowerCase();
            let s = -1;
            if (T === Q || base === Q) s = 0; else if (T.startsWith(Q)) s = 1;
            else if (new RegExp('(^|[\\s\\-&.(])' + ql.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(nome)) s = 2;
            else if (q.length > 2 && nome.includes(ql)) s = 3;
            if (s >= 0) ris.push({ ...c, s: s + (c.ext ? 0.5 : 0) });
        }
        ris.sort((a, b) => a.s - b.s || a.t.length - b.t.length).splice(9);
        if (ris.length) { out.push({ g: 'Titoli' }); ris.forEach(r => out.push({ tipo: 't', ...r })); }
        const sc = [...Object.entries(NOMI_VISTE).map(([v, n]) => ({ tipo: 'v', v, n })), ...SCORCIATOIE.map(([id, n]) => ({ tipo: 's', id, n }))]
            .filter(x => x.n.toLowerCase().includes(ql));
        if (sc.length) { out.push({ g: 'Sezioni' }); out.push(...sc.slice(0, 5)); }
        if (!ris.length && /^[A-Z0-9.\-]{1,12}$/.test(Q)) { out.push({ g: 'Non è in elenco' }); out.push({ tipo: 't', t: Q, n: 'Calcola il fair value al momento', d: null }); }
        return out;
    }
    function disegna() {
        voci = cerca(inp.value);
        const scelte = voci.filter(x => !x.g); sel = Math.min(sel, Math.max(0, scelte.length - 1));
        let i = 0;
        lista.innerHTML = voci.length ? voci.map(x => {
            if (x.g) return `<li class="cmdk-gruppo" role="presentation">${escH(x.g)}</li>`;
            const k = i++;
            const corpo = x.tipo === 't'
                ? `<span class="tk">${escH(x.t)}</span><span class="nm">${escH(x.n)}</span>${x.d ? verdettoBreve(x.d) : ''}`
                : `<span class="nm" style="color:var(--text-main)">${escH(x.n)}</span><span class="vd" style="color:var(--text-muted)">${x.tipo === 'v' ? 'vista' : 'sezione'}</span>`;
            return `<li class="cmdk-voce" role="option" id="cmdk-o${k}" data-k="${k}" aria-selected="${k === sel}" style="--i:${k}">${corpo}</li>`;
        }).join('') : '<li class="cmdk-vuoto">Nessun risultato. Prova con il ticker, per esempio ENI o AAPL.</li>';
        inp.setAttribute('aria-activedescendant', 'cmdk-o' + sel);
    }
    function scegli(k) {
        const x = voci.filter(v => !v.g)[k]; if (!x) return;
        chiudiCerca();
        if (x.tipo === 'v') { location.hash = x.v; return; }
        if (x.tipo === 's') { location.hash = x.id; return; }
        try { apriTitolo(x.t); } catch (e) { location.hash = 'analizza'; }
    }
    function apriCerca() {
        prima = document.activeElement; box.classList.add('aperto'); inp.value = ''; sel = 0; disegna();
        setTimeout(() => inp.focus(), 10);
        try { caricaFvExt().then(() => { if (box.classList.contains('aperto')) disegna(); }); } catch (e) {}
    }
    function chiudiCerca() { box.classList.remove('aperto'); if (prima && prima.focus) prima.focus(); }
    window.apriCerca = apriCerca;
    inp.addEventListener('input', () => { sel = 0; disegna(); });
    inp.addEventListener('keydown', e => {
        const n = voci.filter(v => !v.g).length;
        if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, n); aggiornaSel(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % Math.max(1, n); aggiornaSel(); }
        else if (e.key === 'Enter') { e.preventDefault(); scegli(sel); }
        else if (e.key === 'Escape') { e.preventDefault(); chiudiCerca(); }
    });
    function aggiornaSel() {
        $$('.cmdk-voce', lista).forEach(li => li.setAttribute('aria-selected', String(+li.dataset.k === sel)));
        const li = $('#cmdk-o' + sel); if (li) li.scrollIntoView({ block: 'nearest' });
        inp.setAttribute('aria-activedescendant', 'cmdk-o' + sel);
    }
    lista.addEventListener('click', e => { const li = e.target.closest('.cmdk-voce'); if (li) scegli(+li.dataset.k); });
    lista.addEventListener('pointermove', e => { const li = e.target.closest('.cmdk-voce'); if (li && +li.dataset.k !== sel) { sel = +li.dataset.k; aggiornaSel(); } });
    box.addEventListener('click', e => { if (e.target.hasAttribute('data-chiudi')) chiudiCerca(); });
    document.addEventListener('keydown', e => {
        const scrive = /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')) || e.target.isContentEditable;
        if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); box.classList.contains('aperto') ? chiudiCerca() : apriCerca(); }
        else if (e.key === '/' && !scrive && !box.classList.contains('aperto')) { e.preventDefault(); apriCerca(); }
    });

    // ---------------------------------------------------------------- OGGI: il valore del portafoglio
    const PERIODI = [['1M', '1 mese', 1], ['3M', '3 mesi', 3], ['YTD', 'YTD', 0], ['1A', '1 anno', 12], ['ALL', 'Tutto', -1]];
    let periodo = '1M';
    try { const p = localStorage.getItem('mm_oggi_periodo'); if (PERIODI.some(x => x[0] === p)) periodo = p; } catch (e) {}
    const N = 140;                      // punti della linea, ricampionati, per animare il passaggio da un periodo all'altro
    let Yora = null, animY = 0, valMostrato = null, animV = 0, primaVolta = true, sub = [], scorre = -1;

    function periodiHtml() {
        const g = $('#oggi-periodi'); if (!g || g.dataset.pronto) return;
        g.dataset.pronto = '1';
        g.innerHTML = '<span class="pill" aria-hidden="true"></span>' + PERIODI.map(([k, n]) => `<button type="button" data-p="${k}" aria-pressed="${k === periodo}">${n}</button>`).join('');
        g.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            periodo = b.dataset.p; try { localStorage.setItem('mm_oggi_periodo', periodo); } catch (er) {}
            $$('button', g).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
            pillPeriodo(); disegnaOggi();
        });
        pillPeriodo();
    }
    function pillPeriodo() {
        const g = $('#oggi-periodi'); if (!g) return;
        const b = $('button[aria-pressed="true"]', g), p = $('.pill', g); if (!b || !p) return;
        p.style.left = b.offsetLeft + 'px'; p.style.width = b.offsetWidth + 'px';
    }
    function tagliaPeriodo(pts) {
        if (!pts.length) return [];
        const ult = pts[pts.length - 1].d, def = PERIODI.find(x => x[0] === periodo);
        let da;
        if (def[2] === -1) return pts.slice();
        if (def[2] === 0) da = new Date(ult.getFullYear(), 0, 1);
        else { da = new Date(ult); da.setMonth(da.getMonth() - def[2]); }
        let i = pts.findIndex(p => p.d >= da); if (i < 0) i = pts.length - 1;
        return pts.slice(Math.max(0, i - 1));      // compreso l'ultimo punto prima del periodo, come base
    }
    // variazione tra due punti: rendimento dall'indice (senza versamenti e prelievi), importo dal guadagno cumulato
    function variazione(a, b) {
        let pct = null, imp = null;
        if (a.perf != null && b.perf != null) pct = ((1 + b.perf / 100) / (1 + a.perf / 100) - 1) * 100; else if (a.v > 0) pct = (b.v / a.v - 1) * 100;
        if (a.pl != null && b.pl != null) imp = b.pl - a.pl; else imp = b.v - a.v;
        return { pct, imp };
    }
    function valoreHtml(v) {
        const s = fmtRaw(v), i = s.lastIndexOf(',');
        return i < 0 ? escH(s) : `${escH(s.slice(0, i))}<span class="dec">${escH(s.slice(i))}</span>`;
    }
    function animaValore(a, durata) {
        const el = $('#oggi-valore'); if (!el) return;
        cancelAnimationFrame(animV);
        const da = valMostrato == null ? a * 0.94 : valMostrato;
        if (calmo() || Math.abs(da - a) < 0.005) { valMostrato = a; el.innerHTML = valoreHtml(a); return; }
        const t0 = performance.now();
        const passo = t => { const k = Math.min(1, (t - t0) / durata); valMostrato = da + (a - da) * ease(k); el.innerHTML = valoreHtml(valMostrato); if (k < 1) animV = requestAnimationFrame(passo); else valMostrato = a; };
        animV = requestAnimationFrame(passo);
    }
    function ricampiona(vals) {
        if (!vals.length) return new Array(N).fill(0.5);
        const lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
        const out = [];
        for (let i = 0; i < N; i++) {
            const x = i / (N - 1) * (vals.length - 1), j = Math.floor(x), f = x - j;
            const v = vals[j] + ((vals[Math.min(j + 1, vals.length - 1)]) - vals[j]) * f;
            out.push(1 - (v - lo) / sp);                        // 0 in alto, 1 in basso
        }
        return out;
    }
    const H = 200, PAD = 12;
    const yPx = y => PAD + y * (H - 2 * PAD);
    function tracciato(Y) { return 'M' + Y.map((y, i) => `${(i / (N - 1) * 1000).toFixed(1)},${yPx(y).toFixed(1)}`).join(' L'); }
    function disegnaLinea(Y) {
        const d = tracciato(Y), l = $('#oggi-linea'), a = $('#oggi-area');
        if (l) l.setAttribute('d', d); if (a) a.setAttribute('d', d + ` L1000,${H} L0,${H} Z`);
    }
    function svela() {
        const r = $('#oggi-clip rect'); if (!r) return;
        if (calmo()) { r.setAttribute('width', '1000'); return; }
        r.setAttribute('width', '0'); const t0 = performance.now();
        const passo = t => { const k = Math.min(1, (t - t0) / 1500); r.setAttribute('width', (1000 * ease(k)).toFixed(1)); posPunto(sub.length - 1, k); if (k < 1) requestAnimationFrame(passo); };
        requestAnimationFrame(passo);
    }
    // altezza della linea: il rendimento ponderato per il tempo (indice da perf), così i versamenti non la spostano;
    // il numero grande resta il valore del portafoglio. Senza rendimento per tutti i punti, il valore.
    const altezze = () => (sub.length && sub.every(p => p.perf != null) ? sub.map(p => 1 + p.perf / 100) : sub.map(p => p.v));
    // posizione di un punto del periodo sul grafico (in %), per il cursore e il punto luminoso
    function coord(i) {
        if (!sub.length) return { x: 100, y: 50 };
        const vals = altezze(), lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
        const x = sub.length > 1 ? i / (sub.length - 1) : 1;
        return { x: x * 100, y: yPx(1 - (vals[i] - lo) / sp) / H * 100 };
    }
    function posPunto(i, k) {
        const p = $('#oggi-punto'); if (!p) return;
        if (k != null && k < 1) { p.style.opacity = '0'; return; }
        const c = coord(i); p.style.opacity = '1'; p.style.left = c.x + '%'; p.style.top = c.y + '%';
    }
    function testoVariazione(a, b, quando) {
        const el = $('#oggi-var'); if (!el) return;
        const v = variazione(a, b), cl = (v.pct != null ? v.pct : v.imp) >= 0 ? 'pos' : 'neg';
        if (pubblico()) { el.innerHTML = `<span class="delta ${cl}">${pcs(v.pct || 0)} (${escH(fmtRaw(v.imp, { segno: true }))} punti)</span><span class="quando">${escH(quando)}</span>`; return; }
        el.innerHTML = `<span class="delta ${cl}">${escH(fmtRaw(v.imp, { segno: true }))}${v.pct != null ? ` (${pcs(v.pct)})` : ''}</span><span class="quando">${escH(quando)}</span>`;
    }
    function riposo() {
        if (!sub.length) return;
        const ult = sub[sub.length - 1], pen = sub[sub.length - 2] || ult, ini = sub[0];
        // "Tutto": il rendimento dall'apertura del portafoglio su TradingView, come nella sezione portafoglio
        const def = PERIODI.find(x => x[0] === periodo), vP = def[0] === 'ALL' && ult.perf != null ? { pct: ult.perf } : variazione(ini, ult);
        testoVariazione(pen, ult, `dal ${giorno(pen.d)}`);
        const el = $('#oggi-var');
        if (el && vP.pct != null) el.insertAdjacentHTML('beforeend', `<span class="quando">${def[0] === 'ALL' ? "dall'inizio" : def[0] === 'YTD' ? 'da inizio anno' : def[1].toLowerCase()}: <strong class="${vP.pct >= 0 ? 'pos' : 'neg'}" style="font-weight:600">${pcs(vP.pct)}</strong></span>`);
        animaValore(ult.v, primaVolta ? 1300 : 600);
        posPunto(sub.length - 1);
        const ax = $('#oggi-assi'); if (ax) ax.innerHTML = `<span>${escH(giorno(ini.d, { day: 'numeric', month: 'short', year: periodo === 'ALL' || periodo === '1A' ? 'numeric' : undefined }))}</span><span>${ult.live ? 'adesso' : escH(giorno(ult.d, { day: 'numeric', month: 'short' }))}</span>`;
    }
    function disegnaOggi() {
        if (vistaOra !== 'portafoglio' || typeof perfPoints !== 'function') return;
        if (primaVolta && document.getElementById('intro')) { document.addEventListener('mm-intro-fine', disegnaOggi, { once: true }); return; }
        let pts = [];
        try { pts = perfPoints(); } catch (e) { return; }
        if (!pts.length) return;
        periodiHtml();
        const tc = $('#cap-titolo'); if (tc) tc.textContent = pubblico() ? 'L\'indice del mio portafoglio' : 'Il mio capitale';
        sub = tagliaPeriodo(pts);
        const Y = ricampiona(altezze());
        const base = $('#oggi-base');
        if (base && sub.length) { const y = coord(0).y; base.setAttribute('y1', y / 100 * H); base.setAttribute('y2', y / 100 * H); }
        // il grafico non parte da zero: punto più alto, più basso e di partenza servono a disegnare la scala
        const gf = $('#oggi-graf');
        if (gf && sub.length > 2) { const A = altezze(), b0 = periodo === 'ALL' && sub.every(p => p.perf != null) ? 1 : A[0], hi = A.indexOf(Math.max(...A)), lo = A.indexOf(Math.min(...A)), f = i => ({ x: coord(i).x * 10, y: coord(i).y / 100 * H, p: (A[i] / b0 - 1) * 100 }); gf.dataset.segni = JSON.stringify([f(hi), f(lo), f(0)]); } else if (gf) delete gf.dataset.segni;
        cancelAnimationFrame(animY);
        if (!Yora || calmo()) { Yora = Y; disegnaLinea(Y); if (primaVolta) svela(); }
        else {
            const Y0 = Yora.slice(), t0 = performance.now();
            const passo = t => { const k = Math.min(1, (t - t0) / 650), e = ease(k); Yora = Y0.map((y, i) => y + (Y[i] - y) * e); disegnaLinea(Yora); if (k < 1) animY = requestAnimationFrame(passo); };
            animY = requestAnimationFrame(passo);
        }
        if (scorre < 0) riposo();
        primaVolta = false;
    }
    // cursore: scorrendo sul grafico il numero grande segue il giorno indicato
    function preparaGrafico() {
        const g = $('#oggi-graf'); if (!g || g.dataset.pronto) return; g.dataset.pronto = '1';
        const cur = $('.cursore', g), dat = $('.data', g), punto = $('#oggi-punto');
        const su = e => {
            if (!sub.length) return;
            const r = g.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
            const i = Math.round(x * (sub.length - 1)); if (i === scorre) return; scorre = i;
            const c = coord(i), p = sub[i];
            g.classList.add('scorre'); punto.classList.remove('ora');
            cur.style.left = c.x + '%'; dat.style.left = Math.min(92, Math.max(8, c.x)) + '%';
            dat.textContent = p.live ? 'adesso' : giorno(p.d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
            posPunto(i);
            cancelAnimationFrame(animV); valMostrato = p.v; $('#oggi-valore').innerHTML = valoreHtml(p.v);
            // "Tutto" conta dall'apertura del portafoglio, come il rendimento scritto a riposo e la scala del grafico
            const tutto = periodo === 'ALL' && p.perf != null;
            testoVariazione(tutto ? { perf: 0, pl: p.pl != null ? 0 : null, v: sub[0].v } : sub[0], p, tutto ? `dall'inizio a ${giorno(p.d)}` : i ? `da inizio periodo a ${giorno(p.d)}` : 'inizio del periodo');
        };
        const giu = () => { if (scorre < 0) return; scorre = -1; g.classList.remove('scorre'); punto.classList.add('ora'); riposo(); };
        g.addEventListener('pointermove', su);
        g.addEventListener('pointerdown', su);
        g.addEventListener('pointerleave', giu);
        g.addEventListener('pointercancel', giu);
        g.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') giu(); });
        // da tastiera: frecce per spostarsi tra i giorni
        g.addEventListener('keydown', e => {
            if (!sub.length || !/Arrow(Left|Right)|Escape/.test(e.key)) return;
            e.preventDefault(); if (e.key === 'Escape') return giu();
            const i = scorre < 0 ? sub.length - 1 : scorre + (e.key === 'ArrowLeft' ? -1 : 1);
            const r = g.getBoundingClientRect(), k = Math.min(sub.length - 1, Math.max(0, i));
            scorre = -2; su({ clientX: r.left + r.width * (sub.length > 1 ? k / (sub.length - 1) : 1) });
        });
        g.addEventListener('blur', giu);
    }

    // titolo del riquadro secondo l'ora di chi legge: i dati sono quelli dell'ultima chiusura
    function titoloQuadro() {
        const el = $('#oggi-quadro-t'); if (!el) return;
        const h = new Date().getHours();
        const t = h < 5 ? 'Il quadro di stanotte' : h < 12 ? 'Il quadro di stamattina' : h < 18 ? 'Il quadro di oggi' : 'Il quadro di stasera';
        if (el.textContent !== t) el.textContent = t;
    }
    titoloQuadro();
    setInterval(titoloQuadro, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) titoloQuadro(); });

    // ---------------------------------------------------------------- OGGI: il quadro della sera e i segnali
    function quadro() {
        const el = $('#oggi-quadro-corpo'); if (!el || typeof tboData === 'undefined' || !tboData) return;
        const m = tboData.mercato, righe = [];
        if (m && m.ampiezza_pct != null) {
            let esito = null; try { esito = tboEsitoFascia(m.fascia); } catch (e) {}
            const st = (m.storia || []).slice(-80), vals = st.map(x => x[1]);
            let sp = '';
            if (vals.length > 2) {
                const lo = Math.min(...vals, 30), hi = Math.max(...vals, 70);
                sp = `<svg class="ampiezza-storia" viewBox="0 0 400 40" preserveAspectRatio="none" role="img" aria-label="Ampiezza del mercato nelle ultime ${vals.length} sedute, da ${num(vals[0], 0)}% a ${num(vals[vals.length - 1], 0)}%">
                    <line x1="0" x2="400" y1="${(40 - (50 - lo) / (hi - lo) * 40).toFixed(1)}" y2="${(40 - (50 - lo) / (hi - lo) * 40).toFixed(1)}" stroke="rgb(var(--c-filo) / .3)" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>
                    <path d="M${vals.map((v, i) => `${(i / (vals.length - 1) * 400).toFixed(1)},${(40 - (v - lo) / (hi - lo) * 40).toFixed(1)}`).join(' L')}"/></svg>`;
            }
            righe.push(`<div class="q-riga">
                <div class="q-testa"><strong>${escH(maiusc(m.nome || ''))}</strong><span>${num(m.ampiezza_pct, 0)}% dei titoli sopra la media a 200 sedute</span></div>
                <div class="gauge" aria-hidden="true"><div class="riemp" data-w="${Math.min(100, m.ampiezza_pct)}"></div>
                  <span class="tacca" style="left:30%"><b>30</b></span><span class="tacca" style="left:50%"><b>50</b></span><span class="tacca" style="left:70%"><b>70</b></span></div>
                ${sp}
                ${esito ? `<p class="q-nota">Con il ${escH(m.nome)} i “Compra” della strategia sono stati in guadagno dopo 12 mesi nel ${num(esito.p12, 0)}% dei casi, contro il ${num(tboStatsDati.contesto.tutti.p12, 0)}% di tutti i segnali.</p>` : ''}
            </div>`);
        }
        const ult = tboData.ultima_seduta, oggiS = (tboData.segnali || []).filter(r => r.d === ult && (r.k === 'c' || r.k === 'x'));
        if (ult) {
            const nC = oggiS.filter(r => r.k === 'c').length, nX = oggiS.length - nC;
            righe.push(`<div class="q-riga"><div class="q-testa"><strong>${oggiS.length} segnal${oggiS.length === 1 ? 'e' : 'i'} TBO</strong><span>seduta di ${escH(giorno(dataIso(ult), { weekday: 'long', day: 'numeric', month: 'long' }))}</span></div>
                <p class="q-nota">${nC} “Compra” e ${nX} chiusur${nX === 1 ? 'a' : 'e'} all'80%, su ${num(tboData.titoli, 0)} titoli esaminati. <a href="#segnali">Vedi i segnali</a></p></div>`);
        }
        const V = typeof labVerifica !== 'undefined' && labVerifica, f = V && (V.fasce || []).find(x => x.k === 'molto_sotto');
        if (f && f.x12 != null) {
            righe.push(`<div class="q-riga"><div class="q-testa"><strong>Il mio modello, alla prova</strong><span>dal ${escH(String(V.dal || '').slice(0, 4) * 1 + 1 || '')}</span></div>
                <p class="q-nota">I titoli oltre il 30% sotto il mio fair value hanno fatto ${f.x12 >= 0 ? 'il ' + num(f.x12, 1) + '% in più' : 'il ' + num(-f.x12, 1) + '% in meno'} del loro mercato nei 12 mesi successivi, su ${num(f.casi, 0)} casi. <a href="#laboratorio">Come l'ho verificato</a></p></div>`);
        }
        el.innerHTML = righe.join('');
        requestAnimationFrame(() => requestAnimationFrame(() => $$('.gauge .riemp', el).forEach(r => r.style.width = r.dataset.w + '%')));
    }
    function precedentiTesto(r) {
        const p = r.pr; if (!p) return '<span style="color:var(--text-muted)">nessun precedente</span>';
        if (r.k === 'c') return p.n12 >= 5 ? `in guadagno dopo 12 mesi nel <strong>${num(p.p12, 0)}%</strong> dei ${p.n12} casi` : '<span style="color:var(--text-muted)">pochi precedenti sul titolo</span>';
        return p.u >= 3 ? `dopo ${p.u} chiusure, prezzo più basso a 3 mesi nel <strong>${num(p.uc, 0)}%</strong> dei casi` : '<span style="color:var(--text-muted)">pochi precedenti sul titolo</span>';
    }
    function segnaliOggi() {
        const tb = $('#oggi-segnali-corpo'); if (!tb || typeof tboData === 'undefined' || !tboData || !tboData.segnali) return;
        const ult = tboData.ultima_seduta;
        const tit = $('#oggi-segnali-titolo'); if (tit && ult) tit.textContent = `I segnali di ${giorno(dataIso(ult), { weekday: 'long', day: 'numeric', month: 'long' })}`;
        const righe = tboData.segnali.filter(r => r.d === ult && (r.k === 'c' || r.k === 'x') && (db[r.t] || r.ext))
            .sort((a, b) => (a.k === b.k ? 0 : a.k === 'c' ? -1 : 1) || ((b.pr && b.pr.p12) || 0) - ((a.pr && a.pr.p12) || 0));
        if (!righe.length) { tb.innerHTML = `<tr><td colspan="5" class="segnali-vuoto">Nessun segnale nell'ultima seduta: la strategia non ha comprato né chiuso posizioni.</td></tr>`; return; }
        const extPronti = (typeof fvExtDati !== 'undefined' && fvExtDati) || (typeof fvExtPoco !== 'undefined' && fvExtPoco);
        if (righe.some(r => r.ext) && !extPronti) { try { caricaFvExtSegnali().then(segnaliOggi); } catch (e) {} }
        tb.innerHTML = righe.slice(0, 8).map(r => {
            const altro = !(db[r.t] && !r.ext), chiave = r.cat ? (String(r.tv || '').split(':')[1] || r.t) : altro ? (chiaveExt(r.tv, r.t) || r.t) : r.t;
            const e = r.cat ? null : altro ? (extPronti && fvExtUno(chiave)) : db[r.t];
            const nome = (e && e.name) || r.n || r.t, curr = r.cat ? (r.cur || '') : (e && e.curr) || (String(r.t).includes('.') ? '' : '$');
            let fv = '<span style="color:var(--text-muted)">—</span>';
            try { if (e) { const v = fvVerdict(e, r.p); if (v && v.key !== 'na') fv = `<span style="color:${v.colore}">${escH(maiusc(String(v.breve).toLowerCase()))}</span>`; } } catch (er) {}
            const prezzo = curr === 'GBp' ? num(r.p, 0) + ' p' : (curr === '$' ? '$' + num(r.p) : num(r.p) + (curr ? ' ' + curr : ''));
            // indici e materie prime: la riga apre il grafico su TradingView (non c'è un fair value)
            return `<tr tabindex="0" role="link" ${r.cat ? `data-tv="${escH(r.tv || '')}" aria-label="Apri il grafico di ${escH(nome)} su TradingView"` : `data-t="${escH(chiave)}" aria-label="Apri l'analisi di ${escH(nome)}"`}>
                <td><span class="nome">${escH(String(nome).replace(/\s+(Depositary receipts|American Depositary Shares|ADR)$/i, '').replace(/,?\s+(S\.?p\.?A\.?|SE|plc|PLC|Inc\.?|AG|Aktiengesellschaft|N\.?V\.?|S\.?A\.?|Corporation|Corp\.?)$/, ''))}</span><span class="tk">${escH(chiave)}</span><span class="prec-mob">${precedentiTesto(r)}</span></td>
                <td><span class="etichetta ${r.k === 'c' ? 'compra' : 'chiusa'}">${r.k === 'c' ? 'Compra' : "Chiusa all'80%"}</span></td>
                <td class="col-media mono-font" style="white-space:nowrap">${escH(prezzo)}</td>
                <td class="col-media" style="white-space:nowrap">${fv}</td>
                <td class="col-larga">${precedentiTesto(r)}</td>
                <td style="text-align:right"><span class="vai" aria-hidden="true">→</span></td></tr>`;
        }).join('');
    }
    const apriRigaSegnale = tr => { if (tr.dataset.tv) window.open('https://it.tradingview.com/chart/?symbol=' + encodeURIComponent(tr.dataset.tv), '_blank', 'noopener'); else apriTitolo(tr.dataset.t); };
    document.addEventListener('click', e => { const tr = e.target.closest && e.target.closest('#oggi-segnali-corpo tr[data-t], #oggi-segnali-corpo tr[data-tv]'); if (tr) apriRigaSegnale(tr); });
    document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const tr = e.target.closest && e.target.closest('#oggi-segnali-corpo tr[data-t], #oggi-segnali-corpo tr[data-tv]'); if (tr) apriRigaSegnale(tr); });

    // ---------------------------------------------------------------- scheda: la scala dei valori
    function disegnaScala() {
        const box = $('#fv-scala'), t = typeof currentFVTicker !== 'undefined' && currentFVTicker; if (!box || !t || !db[t]) return;
        const d = db[t], p = window._fvPrezzo;
        const voci = [['Pavimento', d.fv, 'rgb(var(--c-acct))'], ['FV di mercato', d.fv_mkt, 'rgb(var(--c-info))'], ['FV storico', d.fv_sto, 'rgb(var(--c-viola))']].filter(x => x[1] > 0);
        const tutti = [d.fv_low, d.fv_high, p, ...voci.map(x => x[1])].filter(x => x > 0);
        if (tutti.length < 2) { box.innerHTML = ''; return; }
        const lo = Math.min(...tutti) * 0.9, hi = Math.max(...tutti) * 1.06, X = v => ((v - lo) / (hi - lo) * 100);
        const c = x => Math.min(97, Math.max(3, x));
        let h = '<div class="asse"></div>';
        if (d.fv_low > 0 && d.fv_high > 0) h += `<div class="banda" style="left:${X(d.fv_low)}%; width:${X(d.fv_high) - X(d.fv_low)}%"></div>`;
        voci.sort((a, b) => a[1] - b[1]).forEach((x, i) => {
            h += `<span class="tacca" style="left:${X(x[1])}%; --c:${x[2]}"></span><span class="etic ${i % 2 ? 'giu' : 'su'}" style="left:${c(X(x[1]))}%; --c:${x[2]}">${escH(x[0])}</span>`;
        });
        if (p > 0) h += `<span class="prezzo" style="left:0%"></span><span class="etic ${voci.length % 2 ? 'giu' : 'su'}" style="left:${c(X(p))}%; --c:rgb(var(--c-ink)); font-weight:600">Prezzo</span>`;
        box.innerHTML = h;
        box.setAttribute('role', 'img');
        box.setAttribute('aria-label', `Prezzo ${p > 0 ? num(p) : 'non disponibile'}, banda del fair value da ${d.fv_low > 0 ? num(d.fv_low) : '—'} a ${d.fv_high > 0 ? num(d.fv_high) : '—'}`);
        const pr = $('.prezzo', box);
        if (pr) requestAnimationFrame(() => requestAnimationFrame(() => { pr.style.left = X(p) + '%'; }));
    }

    // ---------------------------------------------------------------- grafici: un solo stile per tutti (Chart.js)
    window.vestiChart = function () {
        if (!window.Chart || !Chart.defaults) return; const C = TEMA.colore;
        const D = Chart.defaults;
        D.font.family = "'IBM Plex Sans', system-ui, sans-serif"; D.font.size = 12; D.color = C('rgb(var(--c-mut))');
        D.borderColor = C('rgb(var(--c-filo) / 0.08)');
        if (D.elements) { D.elements.line.borderWidth = 2; D.elements.line.tension = 0.2; D.elements.point.radius = 0; D.elements.point.hoverRadius = 4; }
        const T = D.plugins && D.plugins.tooltip;
        if (T) { Object.assign(T, { backgroundColor: C('rgb(var(--c-piano) / 0.96)'), titleColor: C('rgb(var(--c-ink))'), bodyColor: C('rgb(var(--c-ink2))'), borderColor: C('rgb(var(--c-filo) / 0.22)'), borderWidth: 1, padding: 12, cornerRadius: 10, boxPadding: 4, usePointStyle: true }); T.titleFont = { weight: '600' }; }
        if (D.plugins && D.plugins.legend) D.plugins.legend.labels = Object.assign(D.plugins.legend.labels || {}, { usePointStyle: true, pointStyle: 'line', boxWidth: 18 });
        D.animation = Object.assign(D.animation || {}, { duration: calmo() ? 0 : 450, easing: 'easeOutQuart' });
    };
    vestiChart();

    // ---------------------------------------------------------------- scheda in un pannello laterale
    // Dalle liste (screener, segnali, mappa, diario, ricerca) la scheda si apre a lato: l'elenco resta dov'era.
    const dlg = $('#cassetto'), corpoC = $('#cassetto-corpo'), casa = $('#fvResult') && $('#fvResult').parentNode;
    const PEZZI = ['fvError', 'fvExtra', 'fvResult'];
    function rimetti() { if (casa) PEZZI.forEach(id => { const el = document.getElementById(id); if (el && el.parentNode !== casa) casa.appendChild(el); }); }
    function chiudiCassetto() { if (dlg && dlg.open) dlg.close(); }
    if (dlg && casa && typeof window.apriTitolo === 'function' && typeof dlg.showModal === 'function') {
        const apriOrig = window.apriTitolo;
        window.apriTitolo = function (t) {
            if (vistaOra === 'analizza') return apriOrig(t);
            PEZZI.forEach(id => { const el = document.getElementById(id); if (el) corpoC.appendChild(el); });
            document.getElementById('fvInput').value = t;
            if (!dlg.open) dlg.showModal();
            corpoC.scrollTop = 0;
            calculateFV();
        };
        dlg.addEventListener('close', rimetti);
        $('#cassetto-chiudi').addEventListener('click', chiudiCassetto);
        dlg.addEventListener('click', e => { if (e.target === dlg) chiudiCassetto(); });     // clic sullo sfondo
        $('#cassetto-pagina').addEventListener('click', e => { e.preventDefault(); chiudiCassetto(); location.hash = 'analizza'; });
    }

    // ---------------------------------------------------------------- Indice MM: il mio portafoglio come se fosse un titolo
    // Base 100 all'apertura del portafoglio; si muove solo con il rendimento (TWR, al netto di versamenti e prelievi),
    // sempre in euro al cambio di ogni giorno, così il "prezzo" non dipende dalla valuta scelta sul sito.
    // Nome come FTSE MIB 40: MM + il numero di posizioni (titoli e obbligazioni, più ogni ETF o fondo dei piani di accumulo),
    // arrotondato alla decina più vicina e a metà verso il basso: fino a 45 resta MM 40, da 46 diventa MM 50.
    let NOME_MM = 'MM 40';
    function aggiornaNomeMM() {
        let n = 0;
        try { n = ((portfolioData && portfolioData.positions) || []).length; } catch (e) {}
        try { if (typeof pacPiani === 'function') pacPiani().forEach(p => (p.strumenti || []).forEach(x => { if (x.quote > 0 || x.valore > 0) n++; })); } catch (e) {}
        if (!n) return;
        const nome = 'MM ' + Math.max(10, Math.ceil((n - 5) / 10) * 10);
        if (nome === NOME_MM) return;
        NOME_MM = nome;
        $$('#nastro-pista .nastro-voce.mm .tk, .cap-mm .tk').forEach(el => el.textContent = nome);
        if ($('#mm-scheda')) { const t = $('#cassetto-titolo'); if (t) t.textContent = nome; }
        requestAnimationFrame(velocitaNastro);
    }
    const isoD = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    function serieMM() {
        if (typeof perfPointsUsd !== 'function') return [];
        let pts = []; try { pts = perfPointsUsd().filter(p => p.perf != null); } catch (e) { return []; }
        if (!pts.length) return [];
        const fx = pts.map(p => { try { return p.live ? fxOra() : fxAl(isoD(p.d)); } catch (e) { return 1; } });
        let I = 1 + pts[0].perf / 100; const out = [{ d: pts[0].d, iso: isoD(pts[0].d), i: 100 * I, live: !!pts[0].live }];
        for (let k = 1; k < pts.length; k++) {
            I *= (1 + pts[k].perf / 100) / (1 + pts[k - 1].perf / 100) * (fx[k - 1] / fx[k]);
            out.push({ d: pts[k].d, iso: isoD(pts[k].d), i: 100 * I, live: !!pts[k].live });
        }
        return out;
    }
    // un indice di confronto in euro, letto nelle stesse date (chiusura dell'ultima seduta fino a quel giorno)
    function serieIndice(S, date, locale) {
        const usd = S.valuta === 'USD' && !locale;
        return date.map(iso => {
            let lo = 0, hi = S.d.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (S.d[m] <= iso) { r = m; lo = m + 1; } else hi = m - 1; }
            if (r < 0) return null;
            let fx = 1; if (usd) { try { fx = fxAl(iso); } catch (e) { fx = 1; } }
            return S.c[r] / (usd ? fx : 1);
        });
    }
    const PER_MM = [['1M', '1 mese', 1], ['3M', '3 mesi', 3], ['YTD', 'YTD', 0], ['1A', '1 anno', 12], ['ALL', 'Tutto', -1]];
    let perMM = '1A';
    const COL_IDX = { sp500: 'rgb(var(--c-info))', ftsemib: 'rgb(var(--c-su))', msciworld: 'rgb(var(--c-viola))' };
    function renderMM() {
        const box = $('#mm-scheda'); if (!box) return;
        const tutta = serieMM();
        if (tutta.length < 3) { box.innerHTML = '<p class="mm-nota">I dati del portafoglio non sono ancora arrivati: riprova tra un momento.</p>'; return; }
        const ult = tutta[tutta.length - 1], pen = tutta[tutta.length - 2];
        const def = PER_MM.find(x => x[0] === perMM);
        let i0 = 0;
        if (def[2] !== -1) {
            const da = new Date(ult.d); if (def[2] === 0) { da.setMonth(0); da.setDate(0); } else da.setMonth(da.getMonth() - def[2]);
            for (let k = 0; k < tutta.length; k++) { if (tutta[k].d <= da) i0 = k; else break; }
        }
        const T = tutta.slice(i0), date = T.map(p => p.iso);
        const B = (typeof benchDati !== 'undefined' && benchDati && benchDati.serie) || {};
        const linee = [{ k: 'mm', nome: NOME_MM, col: 'var(--accent)', v: T.map(p => p.i) }]
            .concat(Object.entries(B).map(([k, S]) => ({ k, nome: S.nome, col: COL_IDX[k] || 'rgb(var(--c-ink2))', v: serieIndice(S, date), loc: S.valuta === 'USD' ? serieIndice(S, date, true) : null })));
        // ogni linea in base 100 al primo giorno del periodo
        linee.forEach(l => {
            const b = l.v.find(x => x > 0); l.r = l.v.map(x => (x > 0 && b ? x / b * 100 : null)); const last = [...l.r].reverse().find(x => x != null); l.rend = last != null ? last / 100 - 1 : null;
            // gli indici in dollari: anche il rendimento in dollari, quello che si legge di solito
            if (l.loc) { const a0 = l.loc.find(x => x > 0), a1 = [...l.loc].reverse().find(x => x > 0); l.rendLoc = a0 && a1 ? a1 / a0 - 1 : null; }
        });
        const vals = linee.flatMap(l => l.r.filter(x => x != null)), lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
        const W = 1000, Hh = 260, P = 10, X = j => (T.length > 1 ? j / (T.length - 1) : 1) * W, Y = v => P + (1 - (v - lo) / sp) * (Hh - 2 * P);
        const path = l => { let d = '', su = false; l.r.forEach((v, j) => { if (v == null) { su = false; return; } d += (su ? ' L' : ' M') + X(j).toFixed(1) + ',' + Y(v).toFixed(1); su = true; }); return d.trim(); };
        // statistiche del periodo
        const rDay = T.slice(1).map((p, j) => p.i / T[j].i - 1);
        let picco = T[0].i, dd = 0; T.forEach(p => { picco = Math.max(picco, p.i); dd = Math.min(dd, p.i / picco - 1); });
        const vol = a => { if (a.length < 5) return null; const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) * Math.sqrt(252); };
        const spx = linee.find(l => l.k === 'sp500'), rSpx = spx ? spx.v.slice(1).map((v, j) => (v && spx.v[j] ? v / spx.v[j] - 1 : null)).filter(x => x != null) : [];
        const pos = rDay.filter(x => x > 0).length;
        const sg = (x, d = 2) => x == null ? '—' : (x >= 0 ? '+' : '−') + Math.abs(x * 100).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
        const cl = x => x == null ? '' : x > 0 ? 'su' : x < 0 ? 'giu' : '';
        const dGiorno = ult.i / pen.i - 1;
        const quando = ult.live ? 'stima in tempo reale' : 'chiusura del ' + ult.d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
        const inizio = tutta[0].d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
        box.innerHTML = `
            <div class="mm-testa">
                <div class="mm-marchio"><b class="tk">MM</b><div><div class="mm-nome">${escH(NOME_MM)}<button type="button" class="gl-i" data-gl="mm40,twrr" aria-label="Che cos'è ${escH(NOME_MM)}">?</button></div><div class="mm-sotto">L'indice del mio portafoglio personale, in euro · base 100 a ${escH(inizio)}</div></div></div>
                <div class="mm-prezzo"><span class="v">${ult.i.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span class="c ${cl(dGiorno)}">${sg(dGiorno)}</span><span class="q">${escH(quando)}</span></div>
            </div>
            <div class="oggi-periodi mm-periodi" role="group" aria-label="Periodo">${PER_MM.map(([k, n]) => `<button type="button" data-p="${k}" aria-pressed="${k === perMM}">${n}</button>`).join('')}</div>
            <div class="mm-graf"><svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-hidden="true">
                <line x1="0" x2="${W}" y1="${Y(100).toFixed(1)}" y2="${Y(100).toFixed(1)}" class="base"/>
                ${linee.slice(1).map(l => `<path d="${path(l)}" stroke="${l.col}" class="idx"/>`).join('')}
                <path d="${path(linee[0])}" class="mm"/></svg></div>
            <div class="mm-assi"><span>${escH(T[0].d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }))}</span><span>${escH(ult.live ? 'adesso' : ult.d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
            <div class="mm-legenda">${[...linee].sort((x, y) => (y.rend ?? -Infinity) - (x.rend ?? -Infinity)).map((l, n) => `<div class="${l.k === 'mm' ? 'mm-io' : ''}"><em class="mm-pos">${n + 1}°</em><i style="background:${l.col}"></i><span>${escH(l.nome)}${l.loc ? '<small>in euro</small>' : ''}</span><b class="${cl(l.rend)}">${sg(l.rend, 1)}${l.rendLoc != null ? `<small>in dollari ${sg(l.rendLoc, 1)}</small>` : ''}</b></div>`).join('')}</div>
            <div class="mini-kpi mm-kpi">
                <div><div class="l"><span data-gl="drawdown">Perdita massima dal picco</span></div><div class="v ${cl(dd)}">${sg(dd, 1)}</div><div class="s">nel periodo scelto</div></div>
                <div><div class="l"><span data-gl="volatilita">Volatilità annua</span></div><div class="v">${vol(rDay) == null ? '—' : (vol(rDay) * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + '%'}</div><div class="s">S&amp;P 500 in euro: ${vol(rSpx) == null ? '—' : (vol(rSpx) * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + '%'}</div></div>
                <div><div class="l">Giornate in rialzo</div><div class="v">${rDay.length ? Math.round(pos / rDay.length * 100) + '%' : '—'}</div><div class="s">${pos} su ${rDay.length} sedute</div></div>
            </div>
            <p class="mm-nota">${escH(NOME_MM)} misura il rendimento del mio portafoglio personale al netto di versamenti e prelievi (rendimento ponderato per il tempo), in euro al cambio di ogni giorno, dividendi e cedole compresi. Gli indici di confronto sono convertiti in euro allo stesso modo e non comprendono i dividendi: per S&amp;P 500 e MSCI World il rendimento in euro è diverso da quello in dollari che si legge di solito, perché conta anche quanto si è mosso il cambio (è indicato sotto ciascuno). Non è un fondo né uno strumento acquistabile: è solo il modo in cui misuro i miei risultati.</p>
            <div class="mm-azioni"><a href="#portafoglio" class="sch-btn mm-vai">Vai al mio portafoglio</a><button type="button" class="sch-btn mm-condividi">Condividi</button></div>`;
        $('.mm-periodi', box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; perMM = b.dataset.p; renderMM(); });
        $('.mm-condividi', box).addEventListener('click', async () => {
            const url = 'https://matteomazzerotrading.github.io/trading-hub/mm40.html', titolo = `${NOME_MM}: l'indice del mio portafoglio`;
            try { if (navigator.share) { await navigator.share({ title: titolo, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
            try { await navigator.clipboard.writeText(url); if (typeof showToast === 'function') showToast('Link copiato'); } catch (e) { prompt('Copia il link', url); }
        });
        $('.mm-vai', box).addEventListener('click', e => { e.preventDefault(); if (dlg && dlg.open) dlg.close(); setTimeout(() => { location.hash = 'portafoglio'; }, 60); });
    }
    window.serieMM = serieMM; window.nomeMM = () => NOME_MM;
    window.apriSchedaMM = function () {
        if (!dlg || typeof dlg.showModal !== 'function') { location.hash = 'portafoglio'; return; }
        rimetti();
        const vecchio = $('#mm-scheda'); if (vecchio) vecchio.remove();
        const box = document.createElement('div'); box.id = 'mm-scheda'; box.className = 'mm-scheda'; corpoC.appendChild(box);
        dlg.classList.add('mm'); const t = $('#cassetto-titolo'); if (t) t.textContent = NOME_MM;
        if (typeof caricaBenchmark === 'function' && (typeof benchDati === 'undefined' || !benchDati)) { try { caricaBenchmark().then(renderMM); } catch (e) {} }
        renderMM();
        if (!dlg.open) dlg.showModal();
        if (!(history.state && history.state.foglio)) history.pushState({ foglio: 1 }, '');
        corpoC.scrollTop = 0;
    };
    if (dlg) dlg.addEventListener('close', () => { const b = $('#mm-scheda'); if (b) b.remove(); dlg.classList.remove('mm'); const t = $('#cassetto-titolo'); if (t) t.textContent = 'Scheda del titolo'; });

    // ---------------------------------------------------------------- indice della vista: scorciatoie alle parti della pagina
    const INDICI = {
        mercato: [['#mappa', 'Mappa'], ['#screener', 'Screener'], ['#confronto', 'Confronto'], ['#tassi', 'Tassi'], ['#pattern', 'Pattern'], ['#news', 'Notizie'], ['#total-watchlist', 'Watchlist']],
        segnali: [['#tbo', 'I segnali della settimana'], ['#tbo-stats', 'Track record'], ['#tbo-regole', 'La strategia'], ['#momentum', 'Classifica Momentum']],
        portafoglio: [['#portfolio', 'Riepilogo'], ['#posizioni', 'Posizioni'], ['#pos3d', 'Guadagni e perdite'], ['#pac-box', 'Piani di accumulo'], ['#div-box', 'Dividendi'], ['#diario-box', 'Diario'], ['#perf-chart-card', 'Andamento'], ['#bench-card', 'Indici'], ['#port-div-card', 'Diversificazione'], ['#myportfolio', 'Simula il tuo']],
    };
    Object.entries(INDICI).forEach(([v, voci]) => {
        const testa = $(`.vista-testa[data-vista="${v}"]`); if (!testa) return;
        const nav = document.createElement('nav'); nav.className = 'indice'; nav.dataset.vista = v; nav.setAttribute('aria-label', 'In questa pagina');
        nav.innerHTML = voci.map(([h, n]) => `<a href="${h}" data-dest="${h}">${escH(n)}</a>`).join('');
        testa.insertAdjacentElement('afterend', nav);
        nav.classList.toggle('vista-on', vistaOra === v);
        nav.addEventListener('click', e => {
            const a = e.target.closest('a'); if (!a) return; e.preventDefault();
            const el = $(a.dataset.dest); if (!el || !el.offsetParent) return;
            const det = el.tagName === 'DETAILS' ? el : $(':scope > details.sez', el); if (det) det.open = true;
            scrollTo({ top: el.getBoundingClientRect().top + scrollY - 130, behavior: calmo() ? 'auto' : 'smooth' });
        });
    });
    // una sezione che si apre: i grafici e i selettori al suo interno prendono le misure giuste
    document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.sez') && e.target.open) requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); aggiornaIndice(); }); }, true);
    // le voci compaiono quando la loro sezione ha i dati
    document.addEventListener('mm-port-live', () => aggiornaIndice()); [900, 2500, 6000].forEach(t => setTimeout(() => aggiornaIndice(), t));
    function aggiornaIndice() {
        const nav = $(`.indice[data-vista="${vistaOra}"]`); if (!nav) return;
        let att = null;
        $$('a', nav).forEach(a => {
            const el = $(a.dataset.dest), vis = !!(el && el.offsetParent);
            a.hidden = !vis;
            if (vis && el.getBoundingClientRect().top < 170) att = a;
        });
        const vis = $$('a:not([hidden])', nav); if (!att) att = vis[0];
        vis.forEach(a => a.classList.toggle('attiva', a === att));
        // la voce attiva resta in vista nella riga che scorre di lato
        if (att && att !== nav._att) {
            nav._att = att;
            const l = att.offsetLeft, r = l + att.offsetWidth;
            if (l < nav.scrollLeft + 8 || r > nav.scrollLeft + nav.clientWidth - 8)
                nav.scrollTo({ left: Math.max(0, l - (nav.clientWidth - att.offsetWidth) / 2), behavior: calmo() ? 'auto' : 'smooth' });
        }
    }

    // ---------------------------------------------------------------- avanzamento della lettura, sotto la barra in alto
    let rafScroll = 0;
    window.addEventListener('scroll', () => {
        if (rafScroll) return;
        rafScroll = requestAnimationFrame(() => {
            rafScroll = 0;
            const h = document.documentElement.scrollHeight - innerHeight;
            document.documentElement.style.setProperty('--letto', h > 0 ? (scrollY / h).toFixed(4) : 0);
            aggiornaIndice();
        });
    }, { passive: true });

    // ---------------------------------------------------------------- tabelle come schede sul telefono: ogni cella prende il nome della sua colonna
    function etichette(tbody) {
        const tab = tbody.closest('table'); if (!tab) return;
        const nomi = $$('thead th', tab).map(th => th.textContent.replace(/[↕▲▼]/g, '').trim());
        $$(':scope > tr', tbody).forEach(tr => { let i = 0; $$(':scope > td', tr).forEach(td => { if (!td.hasAttribute('colspan')) td.dataset.label = nomi[i] || ''; i += +(td.getAttribute('colspan') || 1); }); });
    }
    ['#scr-tbody', '#pat-tbody', '#tbo-tbody'].forEach(q => {
        const tb = $(q); if (!tb) return;
        tb.closest('table').classList.add('schede-mobile');
        new MutationObserver(() => etichette(tb)).observe(tb, { childList: true });
        etichette(tb);
    });

    // ---------------------------------------------------------------- il nastro delle quotazioni, con il mio capitale come se fosse un titolo (MM)
    // Prezzi dallo screener pubblico di TradingView (ritardati), aggiornati ogni minuto mentre la pagina è visibile.
    const NASTRO = [['SP:SPX', 'S&P 500', 2], ['NASDAQ:NDX', 'Nasdaq 100', 2], ['FTSE:FTSEMIB', 'FTSE MIB', 0], ['TVC:GOLD', 'Oro', 2], ['TVC:USOIL', 'Petrolio WTI', 2],
        ['FX:EURUSD', 'EUR/USD', 4], ['NASDAQ:NVDA', 'Nvidia', 2], ['NASDAQ:AAPL', 'Apple', 2], ['NASDAQ:MSFT', 'Microsoft', 2], ['NASDAQ:META', 'Meta', 2],
        ['NYSE:BRK.B', 'Berkshire', 2], ['MIL:RACE', 'Ferrari', 2], ['XETR:SAP', 'SAP', 2], ['NYSE:JPM', 'JPMorgan', 2], ['NASDAQ:AMZN', 'Amazon', 2]];
    const numIt = (v, d) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
    function voceHtml(k, nome, mm) {
        return `<${mm ? 'a href="#portafoglio"' : 'span'} class="nastro-voce${mm ? ' mm' : ''}" data-k="${escH(k)}">${mm ? `<b class="tk">${escH(NOME_MM)}</b>` : ''}<span class="n">${escH(nome)}</span><span class="p">—</span><span class="c"></span></${mm ? 'a' : 'span'}>`;
    }
    function preparaNastro() {
        const pista = $('#nastro-pista'); if (!pista || pista.dataset.pronto) return; pista.dataset.pronto = '1';
        const giro = `<div class="nastro-giro">${voceHtml('MM', 'Matteo Mazzero', true)}${NASTRO.map(([s, n]) => voceHtml(s, n)).join('')}</div>`;
        pista.innerHTML = giro + giro.replace('class="nastro-giro"', 'class="nastro-giro" aria-hidden="true"').replace(/<a href/g, '<a tabindex="-1" href');
        pista.addEventListener('click', e => { const a = e.target.closest('.nastro-voce.mm'); if (!a) return; e.preventDefault(); window.apriSchedaMM(); });
        requestAnimationFrame(velocitaNastro);
    }
    function velocitaNastro() {
        const g = $('#nastro-pista .nastro-giro'); if (!g || !g.offsetWidth) return;
        $('#nastro-pista').style.setProperty('--durata', Math.round(g.offsetWidth / 42) + 's');     // circa 42 px al secondo
    }
    function scriviVoce(k, prezzo, pct) {
        $$(`#nastro-pista .nastro-voce[data-k="${CSS.escape(k)}"]`).forEach(el => {
            $('.p', el).textContent = prezzo;
            const c = $('.c', el);
            if (pct == null || !isFinite(pct)) { c.textContent = ''; c.className = 'c'; return; }
            c.textContent = pcs(pct); c.className = 'c ' + (pct > 0.004 ? 'su' : pct < -0.004 ? 'giu' : '');
        });
    }
    let nastroTs = 0;
    async function caricaNastro() {
        preparaNastro();
        if (document.hidden || Date.now() - nastroTs < 50000) return; nastroTs = Date.now();
        const dati = {};
        try {
            const r = await fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(8000),
                body: JSON.stringify({ symbols: { tickers: NASTRO.map(x => x[0]) }, columns: ['close', 'change'] }) });
            for (const x of ((await r.json()).data || [])) if (x.d && x.d[0] > 0) dati[x.s] = { close: x.d[0], change: x.d[1] };
        } catch (e) {}
        // gli indici e le materie prime che lo screener non restituisce: una richiesta per simbolo
        await Promise.all(NASTRO.filter(([s]) => !dati[s]).map(([s]) => fetch('https://scanner.tradingview.com/symbol?symbol=' + encodeURIComponent(s) + '&fields=close,change&no_404=true', { signal: AbortSignal.timeout(6000) })
            .then(r => r.json()).then(j => { if (j && j.close > 0) dati[s] = j; }).catch(() => {})));
        NASTRO.forEach(([s, , d]) => { const x = dati[s]; if (x) scriviVoce(s, numIt(x.close, d), x.change); });
        requestAnimationFrame(velocitaNastro);
    }
    // MM: l'indice del portafoglio (base 100, in euro) e la variazione dall'ultima chiusura
    function nastroMM() {
        preparaNastro();
        aggiornaNomeMM();
        const S = serieMM(); if (S.length < 2) return;
        const ult = S[S.length - 1], pen = S[S.length - 2];
        scriviVoce('MM', numIt(ult.i, 2), (ult.i / pen.i - 1) * 100);
        $$('#nastro-pista .nastro-voce.mm').forEach(el => el.title = `${NOME_MM}: il rendimento del mio portafoglio, base 100${ult.live ? ', stima in tempo reale' : ''}. Tocca per la scheda.`);
        if ($('#mm-scheda')) renderMM();
        requestAnimationFrame(velocitaNastro);
    }
    caricaNastro();
    setInterval(caricaNastro, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) caricaNastro(); });

    // ---------------------------------------------------------------- aggancio alle funzioni della pagina
    function dopo(nome, fn) {
        const orig = window[nome]; if (typeof orig !== 'function') return;
        window[nome] = function () { const r = orig.apply(this, arguments); try { if (r && typeof r.then === 'function') r.then(() => fn()); else fn(); } catch (e) {} return r; };
    }
    dopo('renderPortKpi', () => { preparaGrafico(); disegnaOggi(); nastroMM(); });
    dopo('renderTbo', () => { quadro(); segnaliOggi(); });
    dopo('renderTboStats', quadro);
    dopo('setValuta', () => { valMostrato = null; disegnaOggi(); nastroMM(); });
    dopo('calculateFV', disegnaScala);
    dopo('caricaBenchmark', nastroMM);
    window.addEventListener('load', () => {
        preparaGrafico();
        try { caricaVerifica().then(quadro); } catch (e) {}
        setTimeout(() => { disegnaOggi(); quadro(); segnaliOggi(); nastroMM(); }, 50);
    });
    window.addEventListener('resize', () => { pillPeriodo(); velocitaNastro(); if (scorre < 0) posPunto(sub.length - 1); });
    // statistiche di visita senza cookie (GoatCounter), solo se nel <head> c'è il codice dell'account:
    // conta una visita per vista aperta (/#oggi, /#portafoglio…), niente in locale né nelle immagini di anteprima
    (function () {
        const m = document.querySelector('meta[name="mm-statistiche"]'), codice = m && m.content.trim();
        if (!/^[a-z0-9-]+$/i.test(codice || '') || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.hash.startsWith('#og-')) return;
        const s = document.createElement('script');
        s.async = true; s.src = 'https://gc.zgo.at/count.js';
        s.dataset.goatcounter = `https://${codice}.goatcounter.com/count`;
        s.dataset.goatcounterSettings = JSON.stringify({ no_onload: true });
        let ultima = '';
        const conta = () => { const v = document.body.dataset.vista || 'oggi', p = '/#' + v; if (p === ultima || !window.goatcounter || !window.goatcounter.count) return; ultima = p; window.goatcounter.count({ path: p, title: document.title }); };
        s.onload = conta;
        document.head.appendChild(s);
        new MutationObserver(conta).observe(document.body, { attributes: true, attributeFilter: ['data-vista'] });
    })();
    // immagini di anteprima per la condivisione (solo quando le genera il workflow)
    if (location.hash.startsWith('#og-')) { const sc = document.createElement('script'); sc.src = 'assets/og.js?v=1'; document.head.appendChild(sc); }
})();
