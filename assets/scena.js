// Messa in scena: grafici che si disegnano quando entrano nello schermo, scorciatoie agganciate, spunti di ricerca.
(function () {
    'use strict';
    const $ = s => document.querySelector(s), calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // ------------------------------------------------------------ grafici
    const COSA = '.bil-svg, .appr-linee, .appr-curva, .etf-b', visti = new Set();       // visti: i riquadri già animati, che non si ripetono a ogni aggiornamento
    if (window.IntersectionObserver && !calmo()) {
        const io = new IntersectionObserver(v => v.forEach(x => {
            if (!x.isIntersecting) return; const el = x.target; io.unobserve(el); if (el.dataset.chi) visti.add(el.dataset.chi);
            el.classList.remove('attesa'); el.classList.add('disegna'); setTimeout(() => el.classList.remove('disegna'), 2000);
        }), { threshold: .2 });
        const prepara = box => box.querySelectorAll(COSA).forEach((el, i) => {
            if (el.dataset.scena) return; el.dataset.scena = 1;
            if (box.id === 'tassi-corpo') { el.dataset.chi = box.id + i; if (visti.has(el.dataset.chi)) return; }
            el.querySelectorAll('rect').forEach((r, k) => r.style.setProperty('--i', k)); el.classList.add('attesa'); io.observe(el);
        });
        ['#appr-bilancio', '#confronto-corpo', '#tassi-corpo', '#etf-corpo'].forEach(q => { const b = $(q); if (b) { new MutationObserver(() => prepara(b)).observe(b, { childList: true, subtree: true }); prepara(b); } });
        const m = $('#mappa-box'); if (m) { m.classList.add('attesa'); const fatto = () => { if (m.querySelector('svg')) { om.disconnect(); io.observe(m); } }; const om = new MutationObserver(fatto); om.observe(m, { childList: true }); fatto(); }
    }

    // ------------------------------------------------------------ scorciatoie della vista: piene solo quando sono agganciate sotto la barra
    let r = 0; const ferma = () => { r = 0; const n = $('.indice.vista-on'); if (!n) return; const alto = parseFloat(getComputedStyle(n).top) || 0; n.classList.toggle('ferma', scrollY > 8 && n.getBoundingClientRect().top <= alto + 1); };
    addEventListener('scroll', () => { if (!r) r = requestAnimationFrame(ferma); }, { passive: true });
    new MutationObserver(() => requestAnimationFrame(ferma)).observe(document.body, { attributes: true, attributeFilter: ['data-vista'] });

    // ------------------------------------------------------------ Analizza: titoli visti di recente e in portafoglio
    const CH = 'mm_recenti'; const recenti = () => { try { return JSON.parse(localStorage.getItem(CH) || '[]'); } catch (x) { return []; } };
    window.ricordaTitolo = (t, n) => { try { localStorage.setItem(CH, JSON.stringify([[t, n], ...recenti().filter(x => x[0] !== t)].slice(0, 8))); } catch (x) {} spunti(); };
    function spunti() {
        const b = $('#fv-spunti'); if (!b) return;
        const fila = (tit, L) => L.length ? `<div><h3>${tit}</h3><div class="spunti">${L.map(([t, n]) => `<button type="button" data-spunto="${e(t)}">${e(n)}<small>${e(t)}</small></button>`).join('')}</div></div>` : '';
        const mie = ((typeof portfolioData !== 'undefined' && portfolioData && portfolioData.positions) || []).filter(p => p.type === 'stock').sort((a, c) => (c.value || 0) - (a.value || 0)).slice(0, 14).map(p => [p.ticker, p.name]);
        b.innerHTML = fila('Visti di recente', recenti()) + fila('Nel mio portafoglio', mie);
    }
    document.addEventListener('click', ev => { const b = ev.target.closest('[data-spunto]'); if (!b) return; $('#fvInput').value = b.dataset.spunto; calculateFV(); });
    spunti(); let n = 0; const att = setInterval(() => { if ((typeof portfolioData !== 'undefined' && portfolioData) || ++n > 60) { clearInterval(att); spunti(); } }, 400);
})();
