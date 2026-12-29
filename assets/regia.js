/* Regia delle sezioni. Due cose: il cambio di sezione (la tela disegnata da scene-viste.js) e l'ingresso dei contenuti,
   che si compongono la prima volta che entrano nello schermo a ogni visita della sezione. Con "riduci movimento" non fa nulla. */
(function () {
    'use strict';
    const calmo = matchMedia('(prefers-reduced-motion: reduce)'), R = document.documentElement, $$ = (q, r) => [...(r || document).querySelectorAll(q)];
    const ENTRA = 'cubic-bezier(.16,1,.3,1)';

    // ------------------------------------------------------------ la tela del cambio di sezione
    const URL = 'assets/scene-viste.js?v=1', viste = new Set(); let tela = null, manda = null, id = 0, ora = null, rotta = false, tocco = .5, guardia = 0;
    addEventListener('pointerdown', e => { tocco = e.clientX / innerWidth; }, { passive: true, capture: true });
    addEventListener('keydown', () => { tocco = .5; }, { passive: true, capture: true });
    function monta() {
        if (tela || rotta || calmo.matches) return; tela = document.createElement('canvas'); tela.id = 'palco'; tela.setAttribute('aria-hidden', 'true'); document.body.appendChild(tela);
        const rompi = () => { rotta = true; const o = ora; spegni(); if (o) o.cambia(); };
        if (tela.transferControlToOffscreen && window.Worker) {
            try { const w = new Worker(URL), o = tela.transferControlToOffscreen(); w.onmessage = e => dice(e.data.che, e.data.id); w.onerror = rompi; w.postMessage({ canvas: o }, [o]); manda = m => w.postMessage(m); } catch (e) { rompi(); }
        } else { const s = document.createElement('script'); s.src = URL; s.onerror = rompi; s.onload = () => { manda = sceneViste.palco(tela, dice); }; document.head.appendChild(s); }
    }
    const spegni = () => { ora = null; clearTimeout(guardia); if (tela) tela.classList.remove('acceso'); R.classList.remove('titolo-vola'); };
    // dove deve atterrare il titolo: solo se sta su una riga ed è in vista
    function atterraggio() {
        const h = document.querySelector('.vista-testa.vista-on h1'); if (!h || !h.firstChild) return null; const g = document.createRange(); g.selectNodeContents(h); const q = g.getClientRects(); if (q.length !== 1 || q[0].top < 40 || q[0].bottom > innerHeight * .8) return null;
        const k = document.createElement('i'); k.style.cssText = 'display:inline-block;width:0;height:0'; h.insertBefore(k, h.firstChild); const b = k.getBoundingClientRect(); k.remove(); return [q[0].left, b.bottom, parseFloat(getComputedStyle(h).fontSize)];
    }
    function dice(che, n) {
        if (!ora || n !== ora.id) return; const o = ora;
        if (che === 'coperto') { o.fatto = true; o.cambia(); requestAnimationFrame(() => requestAnimationFrame(() => { if (ora !== o) return; const t = o.fermo ? null : atterraggio(); R.classList.toggle('titolo-vola', !!t);
            // gli ingressi si preparano sotto il rame e partono quando si apre: così nulla si vede prima del tempo
            componi(Math.max(0, o.t0 + 920 / o.vel - performance.now()) + 140); requestAnimationFrame(() => requestAnimationFrame(() => { if (ora === o) manda({ pronta: { id: n, titolo: t } }); })); })); }
        else if (che === 'fine') spegni();
    }
    window.REGIA = {
        vai(v, cambia, op) {
            if (rotta || !manda || document.hidden || calmo.matches || R.classList.contains('intro-attesa')) return false;
            if (ora && !ora.fatto) ora.cambia = () => {};          // un secondo tocco prima che il rame abbia coperto: vale l'ultimo
            const prima = !viste.has(v); viste.add(v); R.classList.remove('titolo-vola'); ora = { id: ++id, cambia, fermo: op && op.fermo, fatto: false, t0: performance.now(), vel: prima ? 1 : 1.75 };
            tela.style.width = innerWidth + 'px'; tela.style.height = innerHeight + 'px'; tela.classList.add('acceso');
            // la prima volta la scena si gusta per intero, poi passa quasi al doppio della velocità
            manda({ via: { id, vista: v, x: tocco, vel: ora.vel, scuro: !!(window.TEMA && TEMA.scuro), W: innerWidth, H: innerHeight, dpr: Math.min(devicePixelRatio || 1, 2) } });
            clearTimeout(guardia); const mio = ora; guardia = setTimeout(() => { if (ora === mio) { if (!mio.fatto) mio.cambia(); manda({ stop: 1 }); spegni(); componi(0); } }, 4000); return true;
        },
        // si torna sui propri passi prima che il rame abbia coperto: il cambio si annulla
        attesa: () => !!(ora && !ora.fatto),
        annulla() { if (ora && !ora.fatto) this.ferma(); },
        ferma() { if (ora) { manda({ stop: 1 }); spegni(); } },
    };

    // ------------------------------------------------------------ l'ingresso dei contenuti
    const BLOCCHI = '.vista-testa > p, .indice, .section-header, .tit-3, .card:not(.piatta), .piatta > *, .riass-card, .kpi-container, .mov-due > div, .posiz-comandi, .pos-lista, .pos-tab, .pos3d, .cap-blocco > *, .mkt-card, .tbo-avviso, .avviso-segnali, .tbo-telegram, .screener-controls, .screener-table-wrap, .agenda-g, #fv-spunti > div, .come, .riass-etichetta, .container > .screener-stats, .container > .tbo-grid > *';
    let oss = null, giro = 0, mut = null, fineMut = 0;
    const visibile = el => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
    function componi(ritardo) {
        if (calmo.matches || !window.IntersectionObserver) return; if (oss) oss.disconnect(); if (mut) mut.disconnect(); clearTimeout(fineMut);
        const N = ++giro, visti = new WeakSet(), scegli = () => { const L = $$('.vista-on').flatMap(s => s.matches(BLOCCHI) ? [s] : $$(BLOCCHI, s)).filter(visibile); return L.filter(el => !visti.has(el) && !L.some(a => a !== el && a.contains(el))); }, t0 = performance.now() + ritardo;
        $$('.container.vista-on').forEach(s => window.rinasci && rinasci(s));
        oss = new IntersectionObserver(v => { if (N !== giro) return; v.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left).forEach((x, i) => { oss.unobserve(x.target); entra(x.target, Math.max(0, t0 - performance.now()) + Math.min(i, 9) * 60); }); }, { rootMargin: '0px 0px -3% 0px' });
        const osserva = () => scegli().forEach(el => { visti.add(el); oss.observe(el); }); osserva();
        // i dati che arrivano dopo portano sezioni nuove: entrano anche loro, appena compaiono
        let att = 0; mut = new MutationObserver(() => { if (!att) att = requestAnimationFrame(() => { att = 0; if (N === giro) osserva(); }); }); mut.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'hidden'] }); fineMut = setTimeout(() => mut.disconnect(), 7000);
    }
    const anima = (el, da, o) => el.animate([da, {}], { duration: 760, easing: ENTRA, fill: 'backwards', ...o });
    function entra(el, d) {
        const lastra = el.matches('.card, .riass-card, .pos-lista, .pos-tab, .mkt-card, .tbo-telegram, .screener-table-wrap');
        if (el.matches('.indice')) $$('a:not([hidden])', el).slice(0, 12).forEach((a, i) => anima(a, { opacity: 0, transform: 'translateX(34px)' }, { delay: d + i * 38, duration: 620 }));
        else if (el.matches('.tit-3, .section-header')) anima(el, { opacity: 0, transform: 'translateY(26px)', clipPath: 'inset(0 0 100% 0)' }, { delay: d, duration: 700 });
        // le lastre arrivano dal fondo, inclinate, e si appoggiano sul piano
        else anima(el, lastra ? { opacity: 0, transform: 'perspective(1100px) translateY(64px) rotateX(-14deg) scale(.965)' } : { opacity: 0, transform: 'translateY(34px)' }, { delay: d, duration: lastra ? 900 : 720 });
        dentro(el, d + 130);
    }
    function dentro(el, d) {
        const H = innerHeight, inVista = x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.top < H + 80 && r.bottom > -40; };
        $$('.pos-riga, .mov-riga, tbody tr, .agenda-riga, .riass-notizie li, .spunti button', el).filter(inVista).slice(0, 14).forEach((r, i) => anima(r, { opacity: 0, transform: 'translateX(-22px)' }, { delay: d + i * 42, duration: 560 }));
        $$('.mov-riga i', el).concat($$('div[style*="width:"], span[style*="width:"]', el).filter(x => /%/.test(x.style.width) && x.offsetHeight > 2 && x.offsetHeight < 22 && !x.children.length)).filter(inVista).slice(0, 40).forEach((b, i) => { b.style.transformOrigin = '0 50%'; anima(b, { transform: 'scaleX(0)' }, { delay: d + 160 + i * 34, duration: 820 }); });
        $$('.pos-linea', el).filter(inVista).slice(0, 14).forEach((s, i) => { const p = s.querySelector('polyline'), c = s.querySelector('circle'); if (!p) return; const l = p.getTotalLength(); p.animate([{ strokeDasharray: l, strokeDashoffset: l }, { strokeDasharray: l, strokeDashoffset: 0 }], { duration: 760, delay: d + 180 + i * 42, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'backwards' }); if (c) anima(c, { opacity: 0 }, { delay: d + 820 + i * 42, duration: 220 }); });
        $$('#oggi-punto', el).concat(el.id === 'oggi-graf' ? $$('#oggi-punto') : []).forEach(p => anima(p, { opacity: 0 }, { delay: 1150, duration: 350 }));
        $$('.kpi-val, .mini-kpi strong, .screener-stats strong', el).concat(el.matches('.kpi-val') ? [el] : []).filter(inVista).slice(0, 12).forEach((n, i) => conta(n, d + i * 60));
    }
    // i numeri salgono fino al valore; se nel frattempo la pagina li aggiorna, si lascia fare alla pagina
    function conta(el, d) {
        const w = document.createTreeWalker(el, 4), T = []; let n; while (n = w.nextNode()) if (/\d/.test(n.nodeValue) && n.nodeValue.length < 30) T.push(n);
        T.slice(0, 2).forEach(n => {
            const fine = n.nodeValue, m = fine.match(/\d[\d.]*(?:,\d+)?/); if (!m) return; const v = parseFloat(m[0].replace(/\./g, '').replace(',', '.')), dec = (m[0].split(',')[1] || '').length; if (!(v > 0) || /\d{4}-|\d\/\d/.test(fine)) return;
            let ult = fine; const t0 = performance.now() + d, passo = t => { if (n.nodeValue !== ult || !n.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 900)); if (k >= 1) { n.nodeValue = fine; return; } ult = fine.replace(m[0], (v * (1 - Math.pow(1 - k, 4))).toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' })); n.nodeValue = ult; requestAnimationFrame(passo); };
            requestAnimationFrame(passo);
        });
    }
    // una sezione che si apre: il contenuto scende e si compone
    document.addEventListener('toggle', e => {
        const s = e.target; if (calmo.matches || !s.open || !s.matches || !s.matches('details.sez, details.come')) return;
        if (s.matches('.come')) { [...s.children].slice(1).forEach(x => anima(x, { opacity: 0, transform: 'translateY(-10px)' }, { duration: 420 })); return; }
        const c = s.querySelector('.sez-corpo'); if (!c) return; c.animate([{ clipPath: 'inset(0 -40px 100% -40px)' }, { clipPath: 'inset(0 -40px -60px -40px)' }], { duration: 620, easing: ENTRA });
        [...c.children].flatMap(x => x.children.length > 1 && !x.matches('table, .kpi-container, .perf-kpi-bar') ? [...x.children] : [x]).filter(visibile).slice(0, 14).forEach((x, i) => anima(x, { opacity: 0, transform: 'translateY(30px)' }, { delay: 60 + i * 55, duration: 640 })); dentro(c, 160); if (window.rinasci) rinasci(c);
    }, true);

    // ------------------------------------------------------------ all'avvio
    const pronta = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(monta, { timeout: 1500 });
    if (R.classList.contains('intro-attesa')) document.addEventListener('mm-intro-fine', () => { componi(180); setTimeout(pronta, 900); }, { once: true }); else { componi(0); pronta(); }
    viste.add(document.body.dataset.vista);
})();
