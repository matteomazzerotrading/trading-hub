// =============================================================================
// Trading Hub come app: comportamenti in stile One UI (Samsung), caricato dopo tema.js.
// - ogni scheda della barra in basso ricorda dove eri arrivato; ritoccarla riporta in cima
// - transizione tra le schede lungo l'asse della barra (avanti verso destra, indietro verso sinistra)
// - pillola che scivola dietro l'icona attiva
// - titolo grande della vista che, scorrendo, passa nella barra in alto
// - scheda del titolo come foglio dal basso: si trascina giù per chiudere, e il tasto indietro di Android la chiude
// =============================================================================
(function () {
    'use strict';
    const $ = (s, r) => (r || document).querySelector(s);
    const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
    const calmo = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const telefono = () => window.matchMedia('(max-width: 700px)').matches;
    const app = () => window.matchMedia('(hover: none), (max-width: 900px)').matches;
    const ORDINE = ['oggi', 'analizza', 'mercato', 'segnali', 'laboratorio', 'portafoglio'];
    const vibra = ms => { try { if (navigator.vibrate && !calmo()) navigator.vibrate(ms); } catch (e) {} };
    const vistaOra = () => document.body.dataset.vista || 'oggi';

    // ------------------------------------------------------------ posizione di ogni scheda
    const posizioni = {};
    let ripristina = false;
    // chiamata da tema.js quando cambia vista: torna dove eri solo se ci arrivi dalla barra o con il tasto indietro
    window.posizioneVista = v => { const y = ripristina ? (posizioni[v] || 0) : 0; ripristina = false; return y; };

    // ------------------------------------------------------------ scorrimento: barra in alto e titolo che vi si ritira
    const logo = $('.navbar-logo');
    let titoloBarra = null;
    if (logo) { titoloBarra = document.createElement('span'); titoloBarra.className = 'nav-titolo'; titoloBarra.setAttribute('aria-hidden', 'true'); logo.appendChild(titoloBarra); }
    let raf = 0, inBarra = false;
    function aggiornaScorrimento() {
        raf = 0;
        const y = window.scrollY, v = vistaOra();
        posizioni[v] = y;
        document.body.classList.toggle('scorso', y > 4);
        let on = false;
        if (app()) {
            const h = $('.vista-testa.vista-on h1');
            if (h) { on = h.getBoundingClientRect().bottom < 62; if (titoloBarra && titoloBarra.textContent !== h.textContent) titoloBarra.textContent = h.textContent; }
        }
        if (on !== inBarra) { inBarra = on; document.body.classList.toggle('titolo-in-barra', on); }
    }
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(aggiornaScorrimento); }, { passive: true });

    // ------------------------------------------------------------ barra in basso e voci di navigazione
    document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[data-v]'); if (!a) return;
        const v = a.dataset.v, ora = vistaOra();
        if (v === ora && window.REGIA && REGIA.attesa()) return;   // ripensamento a cambio già avviato: ci pensa mostra()
        if (v === ora) {                                     // voce già attiva: si torna in cima
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: calmo() ? 'auto' : 'smooth' });
            return;
        }
        posizioni[ora] = window.scrollY;
        ripristina = true;
        const i = ORDINE.indexOf(v), j = ORDINE.indexOf(ora);
        document.documentElement.dataset.dir = i > j ? 'avanti' : 'indietro';
        setTimeout(() => { delete document.documentElement.dataset.dir; }, 700);
        if (a.closest('.tabbar')) vibra(6);
    }, true);
    // tasto indietro: si torna alla scheda di prima, dov'eri
    window.addEventListener('popstate', () => {
        const h = decodeURIComponent(location.hash.slice(1)) || 'oggi';
        if (ORDINE.includes(h) && h !== vistaOra()) {
            ripristina = true;
            document.documentElement.dataset.dir = ORDINE.indexOf(h) > ORDINE.indexOf(vistaOra()) ? 'avanti' : 'indietro';
            setTimeout(() => { delete document.documentElement.dataset.dir; }, 700);
        }
    });

    // pillola dietro l'icona attiva
    const barra = $('.tabbar'), pill = document.createElement('span');
    pill.className = 'tab-pill'; pill.setAttribute('aria-hidden', 'true');
    if (barra) barra.prepend(pill);
    function muoviPill() {
        const a = barra && $('a.active', barra);
        if (!a || getComputedStyle(barra).display === 'none') { if (pill.classList.contains('pronta')) pill.classList.remove('pronta'); return; }
        const x = a.offsetLeft; pill.style.setProperty('--tw', a.offsetWidth + 'px');
        if (!pill.classList.contains('pronta')) {           // prima volta: al suo posto senza scivolare
            pill.style.transition = 'none'; pill.style.setProperty('--tx', x + 'px'); void pill.offsetWidth;
            pill.style.transition = ''; pill.classList.add('pronta');
        } else pill.style.setProperty('--tx', x + 'px');
    }
    // solo i cambi di classe delle voci (non quelli della pillola stessa, che rimetterebbero in moto l'osservatore)
    if (barra) new MutationObserver(rr => { if (rr.some(r => r.target !== pill)) muoviPill(); }).observe(barra, { subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', () => { muoviPill(); aggiornaScorrimento(); });
    new MutationObserver(() => { inBarra = null; aggiornaScorrimento(); }).observe(document.body, { attributes: true, attributeFilter: ['data-vista'] });

    // ------------------------------------------------------------ scheda del titolo come foglio dal basso
    const dlg = $('#cassetto'), corpo = $('#cassetto-corpo');
    if (dlg && typeof window.apriTitolo === 'function') {
        const apriPrima = window.apriTitolo;
        window.apriTitolo = function () {
            const r = apriPrima.apply(this, arguments);
            // il foglio aperto ha una sua voce nella cronologia: il tasto indietro di Android lo chiude invece di uscire
            if (dlg.open && !(history.state && history.state.foglio)) history.pushState({ foglio: 1 }, '');
            return r;
        };
        function chiudiFoglio() {
            if (!dlg.open || dlg.classList.contains('chiude')) return;
            if (!telefono() || calmo()) { dlg.close(); return; }
            dlg.classList.remove('libero'); dlg.classList.add('chiude');
            setTimeout(() => { dlg.classList.remove('chiude'); dlg.style.removeProperty('--trascina'); dlg.close(); }, 230);
        }
        const chiedi = () => { if (history.state && history.state.foglio) history.back(); else chiudiFoglio(); };
        window.addEventListener('popstate', () => { if (dlg.open) chiudiFoglio(); });
        document.addEventListener('click', e => {
            if (!dlg.open) return;
            if (e.target.closest && e.target.closest('#cassetto-chiudi')) { e.preventDefault(); e.stopImmediatePropagation(); chiedi(); return; }
            if (e.target === dlg) { e.preventDefault(); e.stopImmediatePropagation(); chiedi(); return; }       // tocco sullo sfondo
            if (e.target.closest && e.target.closest('#cassetto-pagina') && history.state && history.state.foglio) {
                e.preventDefault(); e.stopImmediatePropagation();
                history.replaceState(null, '', '#analizza'); dlg.close();
                if (window.mostraVista) window.mostraVista('analizza');
            }
        }, true);
        dlg.addEventListener('cancel', e => { e.preventDefault(); chiedi(); });                                   // Esc
        dlg.addEventListener('close', () => { dlg.style.removeProperty('--trascina'); if (history.state && history.state.foglio) history.back(); });

        // trascinamento verso il basso: dalla maniglia, o dal contenuto quando è già in cima
        let y0 = 0, yPrima = 0, tPrima = 0, v = 0, d = 0, attivo = false, possibile = false, dallaTesta = false;
        dlg.addEventListener('touchstart', e => {
            if (!telefono() || e.touches.length !== 1) { possibile = false; return; }
            dallaTesta = !!(e.target.closest && e.target.closest('.cassetto-testa'));
            if (dallaTesta && e.target.closest('a, button')) { possibile = false; return; }
            possibile = dallaTesta || corpo.scrollTop <= 0;
            attivo = false; d = 0; v = 0;
            y0 = yPrima = e.touches[0].clientY; tPrima = e.timeStamp;
        }, { passive: true });
        dlg.addEventListener('touchmove', e => {
            if (!possibile) return;
            const y = e.touches[0].clientY, dy = y - y0;
            if (!attivo) {
                if (dy > 6 && (dallaTesta || corpo.scrollTop <= 0)) attivo = true;
                else if (dy < -4 && !dallaTesta) { possibile = false; return; }
                else return;
            }
            e.preventDefault();
            d = dy > 0 ? dy : dy * 0.2;                                   // verso l'alto resiste
            const dt = Math.max(1, e.timeStamp - tPrima); v = (y - yPrima) / dt; yPrima = y; tPrima = e.timeStamp;
            dlg.classList.remove('libero'); dlg.style.setProperty('--trascina', d.toFixed(1) + 'px');
        }, { passive: false });
        const fine = () => {
            if (!attivo) { possibile = false; return; }
            attivo = possibile = false;
            if (d > dlg.offsetHeight * 0.22 || v > 0.65) { vibra(8); chiedi(); return; }
            dlg.classList.add('libero'); dlg.style.setProperty('--trascina', '0px');
            setTimeout(() => dlg.classList.remove('libero'), 340);
        };
        dlg.addEventListener('touchend', fine);
        dlg.addEventListener('touchcancel', fine);
    }

    // ------------------------------------------------------------ selettori a segmenti con pillola che scivola
    const SEG = ['#perf-mode-btns', '#perf-period-btns', '#bench-idx-btns', '#bench-per-btns', '#diario-filtri', '#cal-div-base', '#cal-div-vista'];
    function segPill(g) {
        let p = g.querySelector(':scope > .seg-pill');
        if (!p) { p = document.createElement('span'); p.className = 'seg-pill'; p.setAttribute('aria-hidden', 'true'); g.prepend(p); }
        const a = g.querySelector(':scope > .active');
        if (!a || !g.offsetWidth || getComputedStyle(g).position !== 'relative') { p.classList.remove('pronta'); p.style.opacity = '0'; g.classList.remove('seg-viva'); return; }
        p.style.width = a.offsetWidth + 'px'; p.style.transform = `translateX(${a.offsetLeft}px)`; p.style.opacity = '1';
        g.classList.add('seg-viva');
        if (!p.classList.contains('pronta')) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('pronta')));
        // la scelta resta visibile se la riga scorre di lato
        const l = a.offsetLeft, r = l + a.offsetWidth;
        if (l < g.scrollLeft || r > g.scrollLeft + g.clientWidth) g.scrollTo({ left: Math.max(0, l - 24), behavior: 'smooth' });
    }
    function preparaSeg() {
        SEG.forEach(q => {
            const g = $(q); if (!g || g.dataset.seg) return;
            g.dataset.seg = '1'; g.classList.add('seg');
            const ok = rr => rr.some(r => r.type === 'attributes' ? r.target.classList.contains('perf-period-btn')
                : [...r.addedNodes, ...r.removedNodes].some(n => !(n.classList && n.classList.contains('seg-pill'))));
            new MutationObserver(rr => { if (ok(rr)) segPill(g); }).observe(g, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
            if (window.ResizeObserver) new ResizeObserver(() => segPill(g)).observe(g);
            g.addEventListener('click', e => { if (e.target.closest('.perf-period-btn')) vibra(5); });
            segPill(g);
        });
    }

    // ------------------------------------------------------------ avvio
    const avvia = () => { muoviPill(); aggiornaScorrimento(); preparaSeg(); $$('.seg').forEach(segPill); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(avvia);
    window.addEventListener('load', avvia);
    avvia();
})();
