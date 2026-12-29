// Tema del sito, deciso prima che la pagina si disegni: come il dispositivo, al tramonto, chiaro o scuro.
// Contiene anche i colori per i grafici su tela (Chart.js e assets/plastico.js), che non leggono le variabili CSS da soli.
(function () {
    'use strict';
    const R = document.documentElement, CH = 'mm_tema', disp = matchMedia('(prefers-color-scheme: dark)');
    let modo = 'disp'; try { modo = localStorage.getItem(CH) || 'disp'; } catch (e) {}
    // alba e tramonto di oggi per il centro Italia, calcolati dalla data: non serve chiedere la posizione
    function sole(d = new Date(), lat = 42.5, lon = 12.5) {
        const G = Math.PI / 180, n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - .5);
        const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
        const de = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
        const ha = Math.acos(Math.cos(90.833 * G) / (Math.cos(lat * G) * Math.cos(de)) - Math.tan(lat * G) * Math.tan(de)) / G;
        const m = x => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, Math.round(x)));
        return [m(720 - 4 * (lon + ha) - eq), m(720 - 4 * (lon - ha) - eq)];
    }
    const notte = () => { const [a, t] = sole(), o = new Date(); return o < a || o >= t; };
    const scuro = () => modo === 'scuro' || (modo === 'sole' ? notte() : modo === 'disp' ? disp.matches : false);
    let ora = null;
    function applica(graduale) {
        const s = scuro(); if (s === ora) return; ora = s;
        const fai = () => {
            R.classList.toggle('scuro', s); memo = {};
            document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.content = s ? '#1E2123' : '#D3D6D9');
            document.dispatchEvent(new CustomEvent('mm-tema', { detail: { scuro: s } }));
        };
        if (graduale && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) { R.classList.add('luce'); document.startViewTransition(fai).finished.finally(() => R.classList.remove('luce')); }
        else fai();
    }
    let memo = {};
    applica(false);
    disp.addEventListener('change', () => applica(true)); setInterval(() => applica(true), 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) applica(false); });

    // "rgb(var(--c-su) / .5)" → "rgba(8,98,68,.5)"
    const terna = n => memo[n] || (memo[n] = getComputedStyle(R).getPropertyValue(n).trim().split(/\s+/).map(Number));
    function colore(s) {
        if (typeof s === 'string' && s.startsWith('scala:')) { const k = +s.slice(6), a = terna('--c-accv'), b = terna('--c-ink2'), c = terna('--c-taglio2'), m = (p, q, z) => p.map((v, i) => Math.round(v + (q[i] - v) * z)); return `rgb(${(k < .5 ? m(a, b, k * 2) : m(b, c, k * 2 - 1)).join(',')})`; }
        if (typeof s !== 'string' || !s.includes('var(--c-')) return s;
        const m = s.match(/var\((--c-[a-z0-9]+)\)\s*(?:\/\s*(?:calc\()?\s*([\d.]+))?/); if (!m) return s;
        return `rgba(${terna(m[1]).join(',')},${m[2] || 1})`;
    }
    window.TEMA = {
        get modo() { return modo; }, get scuro() { return !!ora; }, sole, notte, colore,
        terna, scegli(m) { modo = m; try { localStorage.setItem(CH, m); } catch (e) {} applica(true); document.dispatchEvent(new Event('mm-tema-scelta')); }
    };

    // ---- esiti del fair value: il motore usa colori fissi, qui diventano ruoli
    const ESITI = { '#3DDC97': 'su', '#4CC38A': 'su', '#4FB3A9': 'ciano', '#8FA3B5': 'mut', '#93A4B6': 'mut', '#E8B04A': 'ambra', '#E8873A': 'acct', '#F0716A': 'giu', '#E8C15A': 'giallo' };
    window.vestiFV = () => { const F = window.FVEngine; if (!F || F._vestito) return; F._vestito = true; const v = F.verdict; F.verdict = function () { const r = v.apply(this, arguments); if (r && ESITI[String(r.colore).toUpperCase()]) r.colore = `rgb(var(--c-${ESITI[r.colore.toUpperCase()]}))`; return r; }; };

    // ---- Chart.js: colori che seguono il tema e spessore dietro linee, barre e torte
    const CHIAVI = /colou?r$/i;
    function vesti(o, k, fondo) {
        if (fondo > 9 || o == null) return o;
        if (typeof o === 'string') return o.includes('var(--c-') ? () => colore(o) : o;
        if (Array.isArray(o)) { if (CHIAVI.test(k) && o.some(x => typeof x === 'string' && (x.includes('var(--c-') || x.startsWith('scala:')))) return c => colore(o[(c.dataIndex || 0) % o.length]); return k === 'datasets' ? o.map(x => vesti(x, '', fondo + 1)) : o; }
        if (typeof o === 'function' && CHIAVI.test(k)) return function () { const r = o.apply(this, arguments); return typeof r === 'string' ? colore(r) : r; };
        if (typeof o === 'object' && (o.constructor === Object)) { const r = {}; for (const q in o) r[q] = q === 'callbacks' || (q === 'data' && Array.isArray(o[q])) || q === 'labels' && Array.isArray(o[q]) ? o[q] : vesti(o[q], q, fondo + 1); return r; }
        return o;
    }
    const mescola = (rgba, col, k) => { const a = String(rgba).match(/[\d.]+/g).map(Number); return `rgb(${[0, 1, 2].map(i => Math.round(a[i] + (col - a[i]) * k)).join(',')})`; };
    const spessore = {
        id: 'spessore',
        beforeDatasetsDraw(ch) {
            const x = ch.ctx, A = ch.chartArea; if (!A || (window.PIANA && PIANA())) return;
            ch.data.datasets.forEach((ds, i) => {
                const M = ch.getDatasetMeta(i); if (M.hidden) return;
                if (M.type === 'bar') M.data.forEach(b => {
                    const { x: X, y: Y, base: B, width: w } = b.getProps(['x', 'y', 'base', 'width'], true), dx = Math.min(9, w * .34), dy = dx * .6, t = Math.min(Y, B), h = Math.abs(B - Y); if (h < .6) return;
                    const c = b.options.backgroundColor; x.fillStyle = mescola(c, 255, .4); x.beginPath(); x.moveTo(X - w / 2, t); x.lineTo(X - w / 2 + dx, t - dy); x.lineTo(X + w / 2 + dx, t - dy); x.lineTo(X + w / 2, t); x.fill();
                    x.fillStyle = mescola(c, 0, .42); x.beginPath(); x.moveTo(X + w / 2, t); x.lineTo(X + w / 2 + dx, t - dy); x.lineTo(X + w / 2 + dx, t + h - dy); x.lineTo(X + w / 2, t + h); x.fill();
                });
                else if (M.type === 'line' && ds.nastro) {
                    const P = M.data.filter(p => !p.skip && isFinite(p.y)), c = P[0] && P[0].options && (typeof ds.borderColor === 'function' ? ds.borderColor() : ds.borderColor), dx = 7, dy = 6; if (P.length < 2 || !c) return;
                    x.save(); x.beginPath(); x.rect(A.left, A.top - 8, A.width + 8, A.height + 8); x.clip();
                    for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], q = Math.max(0, Math.min(1, .5 + (a.y - b.y) / (b.x - a.x || 1) * .2)); x.fillStyle = q > .5 ? mescola(c, 255, (q - .5) * .9) : mescola(c, 0, (.5 - q) * .45 + .1); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(a.x + dx, a.y - dy); x.lineTo(b.x + dx + .5, b.y - dy); x.lineTo(b.x + .5, b.y); x.fill(); }
                    x.restore();
                } else if (M.type === 'doughnut') {
                    x.save(); for (let s = 9; s > 0; s--) M.data.forEach(a => { const g = a.getProps(['x', 'y', 'startAngle', 'endAngle', 'innerRadius', 'outerRadius'], true); x.fillStyle = mescola(a.options.backgroundColor, 0, .45); x.beginPath(); x.arc(g.x, g.y + s, g.outerRadius, g.startAngle, g.endAngle); x.arc(g.x, g.y + s, g.innerRadius, g.endAngle, g.startAngle, true); x.fill(); }); x.restore();
                }
            });
        }
    };
    let vera; const vivi = new Set();
    Object.defineProperty(window, 'Chart', { configurable: true, get: () => vera, set(C) {
        if (typeof C !== 'function') { vera = C; return; }
        vera = class Chart extends C { constructor(el, cfg) { super(el, vesti(cfg, '', 0)); vivi.add(this); } destroy() { vivi.delete(this); return super.destroy(); } };
        try { vera.register(spessore); } catch (e) {}
        setTimeout(() => { if (window.vestiChart) vestiChart(); }, 0);
    } });
    document.addEventListener('mm-tema', () => { if (window.vestiChart) vestiChart(); vivi.forEach(c => { try { c.update('none'); } catch (e) {} }); });
    window.ridisegnaChart = () => vivi.forEach(c => { try { c.draw(); } catch (e) {} });
})();
