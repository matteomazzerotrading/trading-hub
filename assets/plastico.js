// Plastico: i grafici come oggetti con uno spessore. La faccia davanti è il grafico esatto, la profondità non cambia le altezze.
// Contiene la lamina del capitale, i blocchi delle posizioni, le barre dei bilanci, la città del mercato e la scelta del tema.
(function () {
    'use strict';
    const $ = s => document.querySelector(s), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, esce = x => 1 - Math.pow(1 - x, 4), molla = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(8 * x) * (1 - x ** 3);
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const t = n => TEMA.terna('--c-' + n), rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, mis = (a, v, k) => a.map((x, i) => mix(x, Array.isArray(v) ? v[i] : v, k));
    const num = (v, d = 1) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }), seg = (v, d = 1) => (v < 0 ? '−' : '+') + num(Math.abs(v), d) + '%';
    const mat = n => { const c = t(n), s = TEMA.scuro; return { f0: rgb(mis(c, 255, s ? .08 : .13)), f1: rgb(mis(c, 0, s ? .08 : .1)), t: rgb(mis(c, 255, .42)), l: rgb(mis(c, 0, s ? .5 : .46)), c }; };
    const poli = (x, P, col) => { x.fillStyle = col; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
    const vert = (x, y0, y1, m) => { const g = x.createLinearGradient(0, y0, 0, y1 === y0 ? y1 + 1 : y1); g.addColorStop(0, m.f0); g.addColorStop(1, m.f1); return g; };
    const ombra = a => rgb(t('om'), cl(a * (TEMA.scuro ? 1.7 : 1)));
    let prof = 1, piana = false; try { piana = localStorage.getItem('mm_piana') === '1'; prof = piana ? 0 : 1; } catch (x) {}
    window.PIANA = () => piana;
    const TELE = new Set();
    // una tela che si ridisegna da sola quando cambia misura o tema, e nasce la prima volta che entra nello schermo
    function tela(c, disegna, dura = 1300) {
        const x = c.getContext('2d'), o = { c, nasce: calmo || !window.IntersectionObserver ? 1 : 0, disegna() { const W = c.clientWidth, H = c.clientHeight; if (!W || !H) return; const r = Math.min(devicePixelRatio || 1, 2.5); if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); } x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); disegna(x, W, H, o.nasce, r); } };
        TELE.add(o); if (window.ResizeObserver) new ResizeObserver(() => { if (c.isConnected) o.disegna(); else TELE.delete(o); }).observe(c);
        let giro = 0; o.parti = () => { if (calmo || !window.IntersectionObserver) return; const id = ++giro; o.nasce = 0; new IntersectionObserver((v, q) => { if (id !== giro) { q.disconnect(); return; } if (!v.some(z => z.isIntersecting)) return; q.disconnect(); const t0 = performance.now(); (function g() { if (id !== giro) return; o.nasce = cl((performance.now() - t0) / dura); o.disegna(); if (o.nasce < 1 && c.isConnected) requestAnimationFrame(g); })(); }, { threshold: .15 }).observe(c); };
        if (!o.nasce) o.parti();
        o.disegna(); return o;
    }
    const tutte = () => TELE.forEach(o => o.c.isConnected ? o.disegna() : TELE.delete(o));
    // la regia (regia.js) fa rinascere i grafici di una sezione quando ci si entra
    window.rinasci = r => TELE.forEach(o => { if (r.contains(o.c)) { o.parti(); o.disegna(); } });
    document.addEventListener('mm-tema', tutte);
    function blocco(x, X, Y, w, h, dx, dy, m) { if (h < .4) return; if (dx > .5) { poli(x, [[X, Y], [X + dx, Y - dy], [X + w + dx, Y - dy], [X + w, Y]], m.t); poli(x, [[X + w, Y], [X + w + dx, Y - dy], [X + w + dx, Y + h - dy], [X + w, Y + h]], m.l); } x.fillStyle = vert(x, Y, Y + h, m); x.fillRect(X, Y, w, h); }
    function lastra(x, X, Y, w, sp, dx, dy) { const f = t('foglio'), g = t('taglio'); poli(x, [[X, Y], [X + dx, Y - dy], [X + w + dx, Y - dy], [X + w, Y]], rgb(mis(f, 255, TEMA.scuro ? .08 : .3))); poli(x, [[X + w, Y], [X + w + dx, Y - dy], [X + w + dx, Y - dy + sp], [X + w, Y + sp]], rgb(t('taglio2'))); x.fillStyle = rgb(g); x.fillRect(X, Y, w, sp); }
    function targa(x, s, cx, y, W, font = '600 13px "IBM Plex Sans", sans-serif') { x.font = font; const w = x.measureText(s).width + 20, bx = cl(cx - w / 2, 1, W - w - 2); x.fillStyle = rgb(t('taglio2')); x.beginPath(); x.roundRect(bx, y + 3, w, 27, 8); x.fill(); x.fillStyle = rgb(t('foglio')); x.beginPath(); x.roundRect(bx, y, w, 27, 8); x.fill(); x.fillStyle = rgb(t('ink')); x.fillText(s, bx + 10, y + 18.5); }

    // ------------------------------------------------------------ il capitale: una lamina di rame dietro il cursore del sito
    (function () {
        const g = $('#oggi-graf'), lin = $('#oggi-linea'); if (!g || !lin) return;
        const c = document.createElement('canvas'); c.className = 'lamina'; c.setAttribute('aria-hidden', 'true'); g.prepend(c);
        const o = tela(c, (x, W, H, k) => {
            const P = (lin.getAttribute('d') || '').match(/-?[\d.]+[ ,]-?[\d.]+/g); if (!P || P.length < 2) return;
            // una linea netta con la sua scala: a destra le percentuali dall'inizio del periodo
            const mx = 54, mt = 26, w = W - mx, h = H - mt - 16, q = 1, med = mt + h / 2, col = t('accv'), scopri = calmo ? 1 : io(k);
            const Q = P.map(p => { const [a, b] = p.split(/[ ,]/).map(Number), y = b / 200 * h + mt; return [a / 1000 * w, med + (y - med) * q]; }), n = Q.length - 1;
            let S = null; try { S = JSON.parse(g.dataset.segni || 'null'); } catch (_) {}
            if (S && S[0].p > S[1].p) {
                const Y = v => (S[0].y + (S[0].p - v) / (S[0].p - S[1].p) * (S[1].y - S[0].y)) / 200 * h + mt, amp = S[0].p - S[1].p, gr = amp / 4.2, e10 = 10 ** Math.floor(Math.log10(gr)), passo = [1, 2, 2.5, 5, 10].map(z => z * e10).find(z => z >= gr), dec = passo < 1 ? (Math.round(passo * 100) % 10 ? 2 : 1) : passo % 1 ? 1 : 0;
                x.font = '500 13px "IBM Plex Sans", sans-serif'; x.textBaseline = 'middle';
                for (let i = Math.ceil((S[1].p - passo * .2) / passo); i * passo <= S[0].p + passo * .2; i++) { const v = i * passo, y = Y(v); if (y < 6 || y > H - 8) continue; x.strokeStyle = rgb(t('filo'), i ? .16 : .55); x.lineWidth = 1; x.setLineDash(i ? [] : [4, 4]); x.beginPath(); x.moveTo(0, Math.round(y) + .5); x.lineTo(w, Math.round(y) + .5); x.stroke(); x.fillStyle = rgb(t(i ? 'mut' : 'ink2')); x.fillText(i ? seg(v, dec) : '0%', w + 9, y); }
                x.setLineDash([]); x.textBaseline = 'alphabetic';
            }
            x.save(); if (scopri < 1) { x.beginPath(); x.rect(0, 0, w * scopri + 2, H); x.clip(); }          // la linea si traccia da sinistra a destra
            const giro = oy => { x.beginPath(); Q.forEach((p, i) => i ? x.lineTo(p[0], p[1] + oy) : x.moveTo(p[0], p[1] + oy)); };
            x.lineJoin = x.lineCap = 'round';
            if (prof > .05) { x.save(); x.filter = 'blur(4px)'; giro(7); x.strokeStyle = ombra(.26 * prof); x.lineWidth = 3; x.stroke(); x.restore(); }
            giro(0); x.strokeStyle = rgb(col); x.lineWidth = W < 600 ? 2.8 : 3.2; x.stroke(); x.restore();
        }, 1200);
        let r = 0; new MutationObserver(() => { if (!r) r = requestAnimationFrame(() => { r = 0; o.disegna(); }); }).observe(lin, { attributes: true, attributeFilter: ['d'] }); new MutationObserver(() => o.disegna()).observe(g, { attributes: true, attributeFilter: ['data-segni'] });
    })();

    // ------------------------------------------------------------ posizioni: i guadagni sopra la lastra, le perdite sotto
    let posO = null, PO = [], pSel = 0;
    window.posizioni3D = function () {
        const box = $('#pos3d'), pd = typeof portfolioData !== 'undefined' && portfolioData; if (!box || !pd || !pd.positions || !pd.summary) return;
        const S = pd.summary.total_value_usd, et = p => typeof posLabel === 'function' ? posLabel(p) : p.ticker;
        const tk = PO[pSel] && PO[pSel].t;
        PO = pd.positions.map(p => { const D = window.posDati ? posDati(p) : null, v = D ? D.v : p.alloc_pct / 100 * S, pl = D ? D.pl : p.unrealized_pl, c = v - pl; return { t: p.ticker, l: et(p), n: p.name, v: c > 0 ? pl / c * 100 : 0, w: p.alloc_pct, b: p.type === 'stock' }; }).filter(p => isFinite(p.v)).sort((a, b) => b.v - a.v);
        if (PO.length < 3) { box.hidden = true; return; } box.hidden = false; pSel = Math.max(0, PO.findIndex(p => p.t === tk));
        const c = $('#pos3d-tela'), geo = (W, H) => { const dx = (W < 600 ? 7 : 16) * prof, dy = (W < 600 ? 6 : 11) * prof, g = (W - 14 - dx) / PO.length, w = g * (W < 600 ? .74 : .68), hi = Math.max(5, PO[0].v), lo = Math.max(5, -PO[PO.length - 1].v), k = (H - 100) / (hi + lo); return { dx, dy, g, w, k, B: 54 + hi * k }; };
        if (!posO) {
            posO = tela(c, (x, W, H, q) => {
                const { dx, dy, g, w, k, B } = geo(W, H), sp = 6 * prof + 1, R = mat('cremisi'), V = mat('verde'), n = PO.length, X = i => 4 + i * g + (g - w) / 2;
                PO.forEach((p, i) => { if (p.v >= 0) return; const h = -p.v * k * esce(cl(q * 1.8 - i / n * .8)), Y = B + sp; if (prof > .05) { x.fillStyle = ombra(.1); x.fillRect(X(i) + 6, Y + 6, w + dx, h); poli(x, [[X(i) + w, Y], [X(i) + w + dx, Y - dy], [X(i) + w + dx, Y + h - dy], [X(i) + w, Y + h]], R.l); } x.fillStyle = vert(x, Y, Y + h, R); x.fillRect(X(i), Y, w, h); });
                lastra(x, 0, B, W - 6 - dx, sp, dx, dy);
                PO.forEach((p, i) => { if (p.v < 0) return; const h = p.v * k * molla(cl(q * 1.8 - i / n * .8)); if (prof > .05) poli(x, [[X(i) + w, B], [X(i) + w + dx, B - dy], [X(i) + w + dx + h * .3, B - dy], [X(i) + w + h * .3, B]], ombra(.12)); blocco(x, X(i), B - h, w, h, dx, dy, V); });
                const p = PO[pSel]; if (p) { x.globalAlpha = cl(q * 3 - 2); targa(x, `${p.l}  ${seg(p.v)}`, X(pSel) + w / 2 + dx / 2, p.v >= 0 ? B - p.v * k - dy - 36 : Math.min(H - 31, B + sp - p.v * k + 8), W, '700 14px "Bricolage Grotesque", sans-serif'); x.globalAlpha = 1; }
            });
            const prendi = ev => { const { g } = geo(c.clientWidth, c.clientHeight), i = cl(Math.floor((ev.offsetX - 4) / g), 0, PO.length - 1); if (i !== pSel) { pSel = i; posO.disegna(); dett(); } };
            c.addEventListener('pointerdown', prendi); c.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse' || ev.buttons) prendi(ev); });
            c.addEventListener('keydown', ev => { const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return; ev.preventDefault(); pSel = cl(pSel + d, 0, PO.length - 1); posO.disegna(); dett(); });
        } else posO.disegna();
        dett();
    };
    function dett() { const p = PO[pSel], d = $('#pos3d-det'); if (!p || !d) return; d.innerHTML = `<div><b>${e(p.n)}</b><span><strong style="color:rgb(var(--c-${p.v < 0 ? 'giu' : 'su'}))">${seg(p.v)}</strong> dal prezzo di carico, senza dividendi. Pesa il ${num(p.w)}%.</span></div>${p.b ? `<button type="button" class="sch-btn" data-apri3d="${e(p.t)}">Apri la scheda</button>` : ''}`; }
    document.addEventListener('click', ev => { const b = ev.target.closest('[data-apri3d]'); if (b && typeof apriTitolo === 'function') apriTitolo(b.dataset.apri3d); });

    // ------------------------------------------------------------ barre dei bilanci
    window.barre3D = function (box) {
        box.querySelectorAll('canvas[data-barre]').forEach(c => {
            if (c.dataset.ok) return; c.dataset.ok = 1; const V = JSON.parse(c.dataset.barre);
            tela(c, (x, W, H, k) => {
                const ok = V.filter(v => v != null), hi = Math.max(0, ...ok), lo = Math.min(0, ...ok), n = V.length, dx = 6 * prof, dy = 4 * prof, g = (W - dx - 1) / n, w = g * .7, sp = hi - lo || 1, A = H - dy - 5, B = dy + 1 + hi / sp * A, Mu = mat('mut'), U = mat('accv'), N = mat('cremisi');
                const y = v => Math.abs(v) / sp * A; x.fillStyle = rgb(t('filo'), .3); x.fillRect(0, B, W, 1);
                V.forEach((v, i) => { if (v == null) return; const h = Math.max(1.2, y(v) * esce(cl(k * 1.7 - i / n * .7))), X = i * g + (g - w) / 2; blocco(x, X, v >= 0 ? B - h : B + 1, w, h, dx, dy, v < 0 ? N : i === n - 1 ? U : Mu); });
            }, 900);
        });
    };

    // ------------------------------------------------------------ la città del mercato
    let cit = null;
    window.mappa3D = function (box, settori, squarify, modo) {
        let c = box.querySelector('canvas'); if (!c) { box.innerHTML = '<canvas class="citta" tabindex="0" role="img" aria-label="Mappa del mercato: la base è la dimensione della società, l\'altezza lo sconto sul fair value. Trascina per girarla, tocca un titolo per i dettagli."></canvas>'; c = box.firstElementChild; cit = null; }
        const BX = []; for (const S of squarify(settori, -50, -50, 100, 100)) for (const r of squarify(S.a.sort((x, y) => y.v - x.v), S.x + .7, S.y + .7, Math.max(.1, S.w - 1.4), Math.max(.1, S.h - 1.4))) {
            const m = Math.min(.22, r.w * .08, r.h * .08), p = r.pot, su = p != null && p > 0; BX.push({ ...r, x1: r.x + m, y1: r.y + m, x2: r.x + r.w - m, y2: r.y + r.h - m, z: su ? Math.min(p, 110) * .24 + 1.4 : 0, giu: p != null && p < 0 && r.verd.key !== 'na' ? Math.min(-p, 90) * .066 + .4 : 0, et: r.k.replace(/\.US$/, '') });
        }
        const ALTE = BX.filter(b => b.z), pos = new Map(ALTE.map((b, i) => [b, i])), fatto = new Uint8Array(ALTE.length), ORD = [];
        // dal fondo al primo piano: un blocco si disegna dopo quelli che gli stanno dietro
        const sx = [...ALTE].sort((a, b) => a.x1 + a.y1 - b.x1 - b.y1);
        const visita = b => { const pila = [[b, 0]]; while (pila.length) { const T = pila[pila.length - 1], a = T[0], ia = pos.get(a); if (T[1] === 0) { if (fatto[ia]) { pila.pop(); continue; } fatto[ia] = 1; } let giu = null; while (T[1] < sx.length) { const q = sx[T[1]++]; if (q !== a && !fatto[pos.get(q)] && (q.x2 <= a.x1 + .01 || q.y2 <= a.y1 + .01) && !(a.x2 <= q.x1 + .01 || a.y2 <= q.y1 + .01)) { giu = q; break; } } if (giu) pila.push([giu, 0]); else { ORD.push(a); pila.pop(); } } }; sx.forEach(visita);
        const vecchia = cit && cit.sel && cit.sel.k; const st = { BX, ORD, modo, ang: cit ? cit.ang : .72, sel: BX.find(b => b.k === vecchia) || null, P: null };
        if (cit) { Object.assign(cit, st); cit.o.disegna(); return BX; }
        cit = st;
        cit.o = tela(c, (x, W, H, k, dpr) => {
            const { BX, ORD, ang, sel } = cit, th = mix(.0001, ang, prof), el = mix(Math.PI / 2, .62, prof), s = Math.min((W - 8) / mix(104, 146, prof), (H - 18) / mix(104, 146 * Math.sin(el) + 27, prof)), co = Math.cos(th), si = Math.sin(th), se = Math.sin(el), ce = Math.cos(el), ox = W / 2, oy = H / 2 + mix(0, 5 * s * ce, prof);
            const P = cit.P = (X, Y, Z) => [ox + (X * co - Y * si) * s, oy + (X * si + Y * co) * se * s - Z * ce * s], q = (b, z) => [P(b.x1, b.y1, z), P(b.x2, b.y1, z), P(b.x2, b.y2, z), P(b.x1, b.y2, z)];
            const base = { x1: -51.4, y1: -51.4, x2: 51.4, y2: 51.4 }, f = t('foglio'), sc = TEMA.scuro, V = mat('verde'), A = mat('accv'), colP = rgb(mis(f, 255, sc ? .05 : .3)), colR = rgb(mis(f, t('cremisi'), sc ? .42 : .34)), colN = rgb(mis(f, t('mut'), .5)), colA = rgb(mis(f, t('ambra'), sc ? .22 : .2));
            if (prof > .05) { x.save(); x.filter = 'blur(13px)'; poli(x, q(base, -13), ombra(.36 * prof)); x.restore(); }
            const lat = (b, z0, z1, a, d) => { poli(x, [P(b.x2, b.y1, z1), P(b.x2, b.y2, z1), P(b.x2, b.y2, z0), P(b.x2, b.y1, z0)], a); poli(x, [P(b.x1, b.y2, z1), P(b.x2, b.y2, z1), P(b.x2, b.y2, z0), P(b.x1, b.y2, z0)], d); };
            lat(base, -8 * prof, 0, rgb(t('taglio2')), rgb(t('taglio'))); poli(x, q(base, 0), rgb(mis(f, t('piano'), .62)));
            const piatto = b => cit.modo === 'pot' ? (b.pot == null ? colN : rgb(mis(f, t('cremisi'), cl(-b.pot / 90) * (sc ? .6 : .55)))) : b.verd.key === 'sopra' ? colR : b.verd.key === 'na' ? colN : b.verd.key === 'premio_dubbio' ? colA : colP;
            const ink = rgb(t('ink2'));
            const testo = (b, z, col) => { const fs = Math.min((b.x2 - b.x1) / (b.et.length * .72), (b.y2 - b.y1) * .42, 4.6), px = fs * s; if (px < 7.5) return; x.save(); const o = P((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, z); x.setTransform(dpr * co, dpr * si * se, -dpr * si, dpr * co * se, o[0] * dpr, o[1] * dpr); x.textAlign = 'center'; x.fillStyle = col; x.font = `700 ${px}px "Bricolage Grotesque", sans-serif`; const due = b.pot != null && px > 10; x.fillText(b.et, 0, due ? 0 : px * .34); if (due) { x.font = `500 ${px * .64}px "IBM Plex Sans", sans-serif`; x.fillText((b.pot < 0 ? '−' : '+') + Math.abs(b.pot).toFixed(0) + '%', 0, px * .78); } x.restore(); };
            // una buca: si vedono il fondo e le due pareti lontane, ritagliati nella bocca; il nome sta sul bordo, così si legge intero
            const buca = b => { const d = b.giu * prof * (calmo ? 1 : esce(cl(k * 1.5))), forte = cit.modo === 'pot' || b.verd.key === 'sopra', c = forte ? t('cremisi') : b.verd.key === 'premio_dubbio' ? t('ambra') : t('mut'), i = forte ? (cit.modo === 'pot' ? mix(.25, .62, cl(-b.pot / 90)) : .5) : .14; x.save(); x.beginPath(); q(b, 0).forEach((p, j) => j ? x.lineTo(...p) : x.moveTo(...p)); x.clip(); poli(x, q(b, -d), rgb(mis(f, c, i))); const w = mis(f, c, Math.min(1, i + (forte ? .32 : .2))); poli(x, [P(b.x1, b.y1, 0), P(b.x1, b.y2, 0), P(b.x1, b.y2, -d), P(b.x1, b.y1, -d)], rgb(mis(w, 0, .34))); poli(x, [P(b.x1, b.y1, 0), P(b.x2, b.y1, 0), P(b.x2, b.y1, -d), P(b.x1, b.y1, -d)], rgb(mis(w, 0, .16))); x.restore(); testo(b, 0, forte ? '#fff' : ink); };
            BX.forEach(b => { if (!b.z && !(b.giu && prof > .05)) poli(x, q(b, 0), piatto(b)); });
            if (prof > .05) BX.forEach(b => { if (b.giu) buca(b); });
            const Z = b => b.z * (calmo ? 1 : molla(cl(k * 1.7 - (b.x + b.y + 100) / 200 * .7)));
            if (prof > .05 && ORD.length < 900) { x.save(); x.beginPath(); q(base, 0).forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.clip(); x.fillStyle = ombra(.12 * prof); const O = P(0, 0, 0); ORD.forEach(b => { const h = Z(b) * .8, S = P(h, -h * .35, 0), d = [S[0] - O[0], S[1] - O[1]], a = q(b, 0); x.beginPath(); [a[0], [a[0][0] + d[0], a[0][1] + d[1]], [a[1][0] + d[0], a[1][1] + d[1]], [a[2][0] + d[0], a[2][1] + d[1]], a[2], a[1]].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); }); x.restore(); }
            BX.forEach(b => { if (!b.z && !(b.giu && prof > .05)) testo(b, 0, ink); });
            const cima = rgb(mis(V.c, 255, sc ? .3 : .42)), scr = rgb(mis(V.c, 0, .74));
            ORD.forEach(b => { const z = Math.max(.02, Z(b)) * Math.max(.02, prof), S = b === sel; lat(b, 0, z, S ? A.l : V.l, S ? A.f1 : V.f1); poli(x, q(b, z), S ? A.t : cima); if (s > 3) { const a = q(b, z); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = .7; x.beginPath(); x.moveTo(...a[3]); x.lineTo(...a[2]); x.lineTo(...a[1]); x.stroke(); } testo(b, z, S ? rgb(mis(A.c, 0, .8)) : scr); });
            if (sel && !sel.z) { x.strokeStyle = rgb(A.c); x.lineWidth = 2.5; x.beginPath(); q(sel, 0).forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.stroke(); }
        }, 1500);
        const dentro = (p, Q) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > p[1]) !== (Q[j][1] > p[1]) && p[0] < (Q[j][0] - Q[i][0]) * (p[1] - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; };
        const chi = ev => { const p = [ev.offsetX, ev.offsetY], P = cit.P; if (!P) return null; for (let i = cit.ORD.length - 1; i >= 0; i--) { const b = cit.ORD[i], z = b.z * prof; if (dentro(p, [[b.x1, b.y1, z], [b.x2, b.y1, z], [b.x2, b.y1, 0], [b.x2, b.y2, 0], [b.x1, b.y2, 0], [b.x1, b.y2, z]].map(q => P(...q)))) return b; } return cit.BX.find(b => !b.z && dentro(p, [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]].map(q => P(...q, 0)))) || null; };
        let g = null;
        c.addEventListener('pointerdown', ev => { g = [ev.offsetX, cit.ang, 0, chi(ev)]; try { c.setPointerCapture(ev.pointerId); } catch (_) {} });
        c.addEventListener('pointermove', ev => { if (g) { const d = ev.offsetX - g[0]; g[2] = Math.max(g[2], Math.abs(d)); if (g[2] > 6 && !piana) { document.getElementById('mappa-tip').style.display = 'none'; cit.ang = cl(g[1] - d * .004, .3, 1.27); cit.o.disegna(); } return; } if (ev.pointerType === 'mouse') { const b = chi(ev); c.style.cursor = b ? 'pointer' : 'grab'; if (b) mappaTip(b, ev); else document.getElementById('mappa-tip').style.display = 'none'; } });
        c.addEventListener('pointerup', ev => { if (g && g[2] < 7 && g[3]) { const b = g[3]; if (ev.pointerType === 'mouse' || cit.sel === b) { document.getElementById('mappa-tip').style.display = 'none'; apriTitolo(b.k); } cit.sel = b; if (ev.pointerType !== 'mouse') mappaTip(b, ev); cit.o.disegna(); } g = null; });
        c.addEventListener('pointercancel', () => { g = null; }); c.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !g) document.getElementById('mappa-tip').style.display = 'none'; });
        c.addEventListener('keydown', ev => { const d = ev.key === 'ArrowRight' ? -.08 : ev.key === 'ArrowLeft' ? .08 : 0; if (d) { ev.preventDefault(); cit.ang = cl(cit.ang + d, .3, 1.27); cit.o.disegna(); } });
        return BX;
    };

    // ------------------------------------------------------------ vista piana o in rilievo, per tutti i grafici
    function segnaPiana() { document.querySelectorAll('[data-piana]').forEach(b => { b.classList.toggle('active', (b.dataset.piana === '1') === piana); b.setAttribute('aria-pressed', (b.dataset.piana === '1') === piana); }); }
    document.addEventListener('click', ev => {
        const b = ev.target.closest('[data-piana]'); if (!b) return; const v = b.dataset.piana === '1'; if (v === piana) return; piana = v; try { localStorage.setItem('mm_piana', v ? '1' : '0'); } catch (x) {} segnaPiana();
        const a = prof, z = v ? 0 : 1, t0 = performance.now(); (function g() { const k = calmo ? 1 : io(cl((performance.now() - t0) / 700)); prof = mix(a, z, k); tutte(); if (k < 1) requestAnimationFrame(g); else if (window.ridisegnaChart) ridisegnaChart(); })();
    }); segnaPiana();

    // ------------------------------------------------------------ aspetto: la scelta nel menu
    const VOCI = [['disp', 'Dispositivo'], ['sole', 'Tramonto'], ['chiaro', 'Chiaro'], ['scuro', 'Scuro']], ore = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
    function aspetto() {
        const [a, tr] = TEMA.sole(), n = TEMA.notte(), s = TEMA.scuro ? 'scuro' : 'chiaro';
        const nota = TEMA.modo === 'disp' ? `Segue il tuo dispositivo: ora è ${s}.` : TEMA.modo === 'sole' ? (n ? `Resta scuro fino all'alba, alle ${ore(a)}.` : `Diventa scuro da solo al tramonto, alle ${ore(tr)}.`) : `Sempre ${s}.`;
        document.querySelectorAll('.aspetto').forEach(b => { b.innerHTML = `<span class="aspetto-t">Aspetto</span><div class="appr-seg" role="group" aria-label="Aspetto del sito">${VOCI.map(([k, nm]) => `<button type="button" class="perf-period-btn${k === TEMA.modo ? ' active' : ''}" data-tema="${k}" aria-pressed="${k === TEMA.modo}">${nm}</button>`).join('')}</div><p>${nota}</p>`; });
        const ic = $('#nav-tema'); if (ic) ic.innerHTML = TEMA.scuro ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3L7 7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7"/></svg>';
    }
    document.addEventListener('click', ev => {
        const b = ev.target.closest('[data-tema]'); if (b) { TEMA.scegli(b.dataset.tema); return; }
        const n = ev.target.closest('#nav-tema'), f = $('#aspetto-foglio'); if (!f) return; if (n) { const ap = f.hidden; aspetto(); f.hidden = !ap; n.setAttribute('aria-expanded', ap); } else if (!ev.target.closest('#aspetto-foglio')) f.hidden = true;
    });
    document.addEventListener('keydown', ev => { const f = $('#aspetto-foglio'); if (ev.key === 'Escape' && f && !f.hidden) { f.hidden = true; $('#nav-tema').focus(); } });
    document.addEventListener('mm-tema', aspetto); document.addEventListener('mm-tema-scelta', aspetto); aspetto();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tutte);
})();
