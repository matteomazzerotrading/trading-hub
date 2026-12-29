/* Apertura dell'app: un grafico a candele si stampa dal vivo, le ultime quattro candele diventano le aste delle due M
   del logo, il sipario si apre a colonne e il marchio vola al suo posto nella barra.
   Gira in un Worker con OffscreenCanvas, così resta fluida mentre la pagina carica; dove non è possibile gira nella
   pagina (window.introScena). Ogni fotogramma dipende solo dal tempo: disegna(ctx, W, H, t, volo, meta). */
(function () {
    'use strict';
    const NOME = {"g":[[0,"M72 0V-660H288L471 -163H475L654 -660H861V0H725L733 -514H723L525 0H403L208 -514H198L206 0Z"],[923,"M188 14Q145 14 111 -3Q77 -20 57 -53Q38 -87 38 -135Q38 -179 54 -208Q71 -237 103 -255Q135 -273 182 -285Q228 -297 288 -306Q320 -311 341 -316Q362 -320 372 -331Q382 -341 382 -361Q382 -389 362 -409Q342 -429 298 -429Q270 -429 246 -419Q221 -409 203 -389Q186 -369 179 -337L51 -375Q63 -416 85 -447Q107 -478 139 -499Q172 -519 213 -529Q254 -539 302 -539Q378 -539 427 -514Q476 -489 500 -438Q523 -386 523 -306V-216Q523 -181 525 -145Q526 -108 529 -72Q531 -36 535 0H407Q404 -26 400 -58Q397 -91 395 -125H378Q364 -87 338 -55Q312 -23 274 -5Q237 14 188 14ZM249 -90Q268 -90 288 -97Q308 -104 326 -117Q345 -130 360 -149Q375 -168 385 -193L383 -274L406 -270Q388 -257 365 -249Q341 -242 315 -238Q290 -234 265 -229Q240 -224 220 -216Q200 -208 188 -195Q177 -181 177 -157Q177 -126 197 -108Q217 -90 249 -90Z"],[1496,"M260 12Q172 12 130 -35Q89 -81 89 -183V-412H14L16 -524H66Q98 -524 114 -534Q129 -544 133 -570L145 -642H227V-525H359V-408H227V-189Q227 -153 244 -137Q261 -120 295 -120Q314 -120 332 -124Q350 -129 363 -138V-4Q332 6 306 9Q280 12 260 12Z"],[1881,"M260 12Q172 12 130 -35Q89 -81 89 -183V-412H14L16 -524H66Q98 -524 114 -534Q129 -544 133 -570L145 -642H227V-525H359V-408H227V-189Q227 -153 244 -137Q261 -120 295 -120Q314 -120 332 -124Q350 -129 363 -138V-4Q332 6 306 9Q280 12 260 12Z"],[2266,"M309 14Q244 14 193 -4Q143 -22 108 -57Q73 -91 54 -140Q36 -190 36 -253Q36 -315 54 -368Q71 -420 105 -458Q139 -497 188 -518Q237 -539 299 -539Q359 -539 406 -519Q453 -499 484 -460Q515 -421 530 -365Q545 -309 540 -236L129 -233V-311L456 -315L407 -274Q413 -327 399 -361Q386 -395 359 -411Q333 -427 300 -427Q262 -427 234 -407Q205 -387 189 -349Q174 -310 174 -256Q174 -171 211 -131Q247 -91 309 -91Q337 -91 356 -99Q375 -106 388 -118Q401 -131 408 -146Q415 -161 420 -176L545 -150Q537 -113 520 -83Q502 -53 473 -31Q445 -10 404 2Q364 14 309 14Z"],[2835,"M303 14Q224 14 164 -18Q104 -49 70 -111Q36 -172 36 -264Q36 -356 71 -417Q105 -478 165 -509Q226 -539 303 -539Q381 -539 442 -508Q502 -477 537 -416Q571 -354 571 -262Q571 -169 536 -107Q501 -46 440 -16Q379 14 303 14ZM308 -93Q347 -93 373 -111Q399 -129 413 -166Q427 -202 427 -254Q427 -309 412 -347Q398 -386 370 -407Q342 -427 299 -427Q262 -427 235 -409Q208 -391 194 -355Q181 -319 181 -266Q181 -181 214 -137Q248 -93 308 -93Z"],[3651,"M72 0V-660H288L471 -163H475L654 -660H861V0H725L733 -514H723L525 0H403L208 -514H198L206 0Z"],[4574,"M188 14Q145 14 111 -3Q77 -20 57 -53Q38 -87 38 -135Q38 -179 54 -208Q71 -237 103 -255Q135 -273 182 -285Q228 -297 288 -306Q320 -311 341 -316Q362 -320 372 -331Q382 -341 382 -361Q382 -389 362 -409Q342 -429 298 -429Q270 -429 246 -419Q221 -409 203 -389Q186 -369 179 -337L51 -375Q63 -416 85 -447Q107 -478 139 -499Q172 -519 213 -529Q254 -539 302 -539Q378 -539 427 -514Q476 -489 500 -438Q523 -386 523 -306V-216Q523 -181 525 -145Q526 -108 529 -72Q531 -36 535 0H407Q404 -26 400 -58Q397 -91 395 -125H378Q364 -87 338 -55Q312 -23 274 -5Q237 14 188 14ZM249 -90Q268 -90 288 -97Q308 -104 326 -117Q345 -130 360 -149Q375 -168 385 -193L383 -274L406 -270Q388 -257 365 -249Q341 -242 315 -238Q290 -234 265 -229Q240 -224 220 -216Q200 -208 188 -195Q177 -181 177 -157Q177 -126 197 -108Q217 -90 249 -90Z"],[5147,"M34 0V-121L303 -396V-410H39V-525H486V-406L214 -129V-116H488V0Z"],[5659,"M34 0V-121L303 -396V-410H39V-525H486V-406L214 -129V-116H488V0Z"],[6171,"M309 14Q244 14 193 -4Q143 -22 108 -57Q73 -91 54 -140Q36 -190 36 -253Q36 -315 54 -368Q71 -420 105 -458Q139 -497 188 -518Q237 -539 299 -539Q359 -539 406 -519Q453 -499 484 -460Q515 -421 530 -365Q545 -309 540 -236L129 -233V-311L456 -315L407 -274Q413 -327 399 -361Q386 -395 359 -411Q333 -427 300 -427Q262 -427 234 -407Q205 -387 189 -349Q174 -310 174 -256Q174 -171 211 -131Q247 -91 309 -91Q337 -91 356 -99Q375 -106 388 -118Q401 -131 408 -146Q415 -161 420 -176L545 -150Q537 -113 520 -83Q502 -53 473 -31Q445 -10 404 2Q364 14 309 14Z"],[6740,"M65 0V-255L65 -525H184L184 -344H204Q211 -412 230 -454Q250 -497 284 -517Q319 -537 371 -537Q380 -537 391 -536Q402 -535 416 -532L410 -379Q394 -386 376 -389Q358 -392 344 -392Q306 -392 277 -374Q249 -357 233 -323Q216 -289 209 -240V0Z"],[7162,"M303 14Q224 14 164 -18Q104 -49 70 -111Q36 -172 36 -264Q36 -356 71 -417Q105 -478 165 -509Q226 -539 303 -539Q381 -539 442 -508Q502 -477 537 -416Q571 -354 571 -262Q571 -169 536 -107Q501 -46 440 -16Q379 14 303 14ZM308 -93Q347 -93 373 -111Q399 -129 413 -166Q427 -202 427 -254Q427 -309 412 -347Q398 -386 370 -407Q342 -427 299 -427Q262 -427 235 -409Q208 -391 194 -355Q181 -319 181 -266Q181 -181 214 -137Q248 -93 308 -93Z"]],"w":7759};
    const BIANCO = [255, 255, 255], ARDESIA = [36, 40, 44], RAME = [198, 78, 22];
    let ORO, VERDE, ROSSO, INK, PIANO, FILO;
    const tema = scuro => { [ORO, VERDE, ROSSO, INK, PIANO, FILO] = scuro ? [[245, 128, 63], [34, 177, 131], [240, 72, 108], [243, 243, 241], [30, 33, 35], [196, 202, 208]] : [[194, 74, 18], [15, 138, 98], [194, 34, 76], [23, 25, 27], [211, 214, 217], [52, 58, 64]]; };
    tema(false);
    const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, fase = (t, da, dura) => cl((t - da) / dura);
    const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, esce = x => 1 - Math.pow(1 - x, 3), esce5 = x => 1 - Math.pow(1 - x, 5), lisci = x => x * x * (3 - 2 * x);
    const mollaFn = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(9 * x) * (1 - x * x * x);
    const rgb = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, mixC = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
    const caso = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

    // ---- il mercato in scena: sempre lo stesso, un rialzo con due ritracciamenti
    const N = 34, C = [];
    (function () {
        let p = 0;
        for (let i = 0; i < N; i++) {
            const onda = Math.sin(i * .42 + .6) * .55 + Math.sin(i * 1.07) * .25, d = .2 + onda * .95 + (caso(i) - .5) * 1.5, o = p + (caso(i + 90) - .5) * .18, c = o + d;
            C.push({ o, c, h: Math.max(o, c) + .12 + caso(i + 40) * .75, l: Math.min(o, c) - .12 - caso(i + 70) * .75, v: .25 + caso(i + 20) * .55 + Math.abs(d) * .16 }); p = c;
        }
        // le ultime quattro hanno già la forma delle aste: stoppino sopra, sotto, sotto, sopra
        const q = C[N - 5].c; [[-.1, 1.5, .7, 0], [1.45, .35, 0, .7], [.4, 1.75, 0, .6], [1.7, 3.3, .75, 0]].forEach(([o, c, su, giu], j) => { const i = N - 4 + j; C[i] = { o: q + o, c: q + c, h: q + Math.max(o, c) + su, l: q + Math.min(o, c) - giu, v: .55 + j * .12 }; });
        let m = C[0].c; for (const k of C) { m += (k.c - m) * .24; k.m = m; }
    })();
    const T = { stampa: 1.3, forma: 1.22, vu: 1.74, tess: 1.62, nome: 1.98, volo: 2.72, sipario: .74 };
    const ASTE = [{ x: 9, su: 5.5, giu: 0, wx: 11.6 }, { x: 24.8, su: 0, giu: 4.5, wx: 27.4 }, { x: 34, su: 0, giu: 4.5, wx: 36.6 }, { x: 49.8, su: 5.5, giu: 0, wx: 52.4 }];
    let P2 = null;
    const tracciati = () => P2 || (P2 = {
        m1: new Path2D('M9 45V21h5.2L19.5 29.899L24.8 21h5.2V45h-5.2V28.475L19.5 37.972L14.2 28.475V45z'), m2: new Path2D('M34 45V21h5.2L44.5 29.899L49.8 21h5.2V45h-5.2V28.475L44.5 37.972L39.2 28.475V45z'),
        nome: NOME.g.map(([x, d]) => [x, new Path2D(d)]) });
    function tondo(c, x, y, w, h, r) { r = Math.min(r, w / 2, Math.abs(h) / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function alone(c, x, y, r, col, a) { if (a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, a)); g.addColorStop(.35, rgb(col, a * .38)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }

    // si parte dal rame pieno della schermata di avvio, che si ritira verso l'alto
    function fondo(c, W, H, t) { c.fillStyle = rgb(PIANO, 1); c.fillRect(0, 0, W, H); const h = H * (1 - io(fase(t, .02, .42))); if (h > .5) { c.fillStyle = rgb(RAME, 1); c.fillRect(0, 0, W, h); c.fillStyle = 'rgb(110,42,8)'; c.fillRect(0, h, W, 5 * Math.min(1, h / 40)); } }
    // un parallelepipedo: faccia davanti, sopra e lato
    function blocco(c, x, y, w, h, d, col, a) { const f = k => mixC(col, k > 0 ? BIANCO : [0, 0, 0], Math.abs(k)); if (d > .3) { c.fillStyle = rgb(f(.4), a); c.beginPath(); c.moveTo(x, y); c.lineTo(x + d, y - d * .62); c.lineTo(x + w + d, y - d * .62); c.lineTo(x + w, y); c.fill(); c.fillStyle = rgb(f(-.45), a); c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + d, y - d * .62); c.lineTo(x + w + d, y + h - d * .62); c.lineTo(x + w, y + h); c.fill(); } c.fillStyle = rgb(col, a); c.fillRect(x, y, w, h); }

    // volo: istante in cui il marchio parte (Infinity finché la pagina non è pronta); meta: { logo:[x,y,lato], testo:[x,base,corpo] }
    function disegna(c, W, H, t, volo, meta) {
        const S = Math.min(W, H), sip = t - volo, cx = W / 2, p = tracciati();
        c.clearRect(0, 0, W, H);
        // ---- sipario: colonne che si ritirano verso l'alto o verso il basso, come candele
        c.save();
        if (sip > 0) {
            const n = Math.max(9, Math.round(W / (W < 700 ? 38 : 64))), lw = W / n; c.beginPath(); const bordi = [];
            for (let j = 0; j < n; j++) {
                const q = io(fase(sip, .05 + Math.abs(j + .5 - n / 2) / n * .3 + caso(j + 5) * .07, .5)); if (q >= 1) continue;
                const giu = caso(j + 33) > .5, h = H * (1 - q); c.rect(j * lw - .5, giu ? H - h : 0, lw + 1, h); if (q > 0) bordi.push([j * lw + lw / 2, giu ? H - h : h, giu, q]);
            }
            c.clip(); fondo(c, W, H, t); c.restore(); c.save(); c.lineCap = 'round';
            for (const [x, y, giu, q] of bordi) { const a = Math.sin(Math.PI * q), col = giu ? VERDE : ROSSO; c.strokeStyle = rgb(col, .75 * a); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + (giu ? -1 : 1) * 46 * a); c.stroke(); c.fillStyle = rgb(col, .85 * a); c.fillRect(x - lw / 2 + 1, y - 1, lw - 2, 2); }
        } else fondo(c, W, H, t);
        c.restore();

        // ---- grafico
        const esci = fase(t, T.forma, .5), g = cl(S * .1, 36, 52), zoom = mix(.86, 1.12, io(fase(t, 0, T.forma + .3))), G = g * zoom, bw = G * .6;
        const testa = 5 + (N - 5) * (x => 1 - Math.pow(1 - x, 1.9))(fase(t, .06, T.stampa - .06)), k = Math.min(H * .058, S * .125) * zoom;
        const fin = io(fase(t, .75, .6)), cam = mix(testa - W * .17 / G, N - 2.5, fin);
        const mis = i => { const a = cl(Math.floor(i), 0, N - 1), b = Math.min(N - 1, a + 1); return mix(C[a].m, C[b].m, cl(i - a)); };
        const cy = mix(mis(cl(testa - 2, 0, N - 1)), (C[N - 4].o + C[N - 1].c) / 2, fin), X = i => cx + (i - cam) * G, Y = v => H * .5 - (v - cy) * k;
        const L = cl(S * .3, 112, 168), lx = cx - L / 2, ly = H / 2 - L * .66, u = L / 64;
        if (esci < 1) {
            const via = 1 - lisci(esci), entra = lisci(fase(t, 0, .35));
            // griglia dei prezzi, con parallasse
            c.lineWidth = 1; c.strokeStyle = rgb(FILO, .13 * via * entra); c.beginPath();
            const gy = k * 2, y0 = ((Y(0) % gy) + gy) % gy; for (let y = y0; y < H; y += gy) { c.moveTo(0, Math.round(y) + .5); c.lineTo(W, Math.round(y) + .5); }
            const gx = G * 5, x0 = ((X(0) % gx) + gx) % gx; for (let x = x0; x < W; x += gx) { c.moveTo(Math.round(x) + .5, 0); c.lineTo(Math.round(x) + .5, H); } c.stroke();
            // candele lontane, fuori fuoco
            for (let i = 0; i < N; i++) { const x = cx + (i * 2.1 - cam * 1.15 - 6) * G * 1.5; if (x < -G * 3 || x > W + G * 3) continue; const q = C[i], h = Math.abs(q.c - q.o) * k * 2.6 + 30, y = H * .5 - (q.m - cy) * k * .55 + (caso(i + 3) - .5) * H * .5; c.fillStyle = rgb(q.c >= q.o ? VERDE : ROSSO, .07 * via * entra); tondo(c, x, y - h / 2, bw * 2.4, h, 6); c.fill(); c.fillRect(x + bw * 1.2 - 1.5, y - h * .85, 3, h * 1.7); }
            // volumi e media mobile
            for (let i = 0; i < N - 0; i++) { const q = cl((testa - i) / 1.3), x = X(i); if (q <= 0 || x < -G || x > W + G) continue; const h = C[i].v * H * .085 * esce(q) * via; c.fillStyle = rgb(C[i].c >= C[i].o ? VERDE : ROSSO, .34 * via * entra); c.fillRect(x - bw / 2, H - h, bw, h); }
            c.save(); c.lineJoin = c.lineCap = 'round'; c.beginPath(); let primo = true;
            for (let i = Math.max(0, Math.floor(cam - W / G / 2) - 2); i <= Math.min(N - 1, testa); i++) { const x = X(i), y = Y(mis(i)), xm = X(i + .5), ym = Y(mis(i + .5)); if (primo) { c.moveTo(x, y); primo = false; } if (i + .5 <= testa) c.quadraticCurveTo(x, y, xm, ym); else c.lineTo(x, y); }
            c.strokeStyle = rgb(ORO, .16 * via * entra); c.lineWidth = 7; c.stroke(); c.strokeStyle = rgb(ORO, .9 * via * entra); c.lineWidth = 1.8; c.stroke(); c.restore();
        }
        let prezzo = null;
        const forma = i => {                       // candela i mentre si forma: apre, tocca gli estremi, chiude
            const q = C[i], f = cl((testa - i) / 1.35); if (f <= 0) return null; const su = q.c >= q.o, e1 = su ? q.l : q.h, e2 = su ? q.h : q.l;
            const v = f < .22 ? mix(q.o, e1, lisci(f / .22)) : f < .72 ? mix(e1, e2, lisci((f - .22) / .5)) : mix(e2, q.c, lisci((f - .72) / .28)), hi = f < .22 ? Math.max(q.o, v) : f < .72 ? Math.max(q.o, e1, v) : q.h, lo = f < .22 ? Math.min(q.o, v) : f < .72 ? Math.min(q.o, e1, v) : q.l;
            if (f < 1 || i === N - 1) prezzo = [X(i), Y(v), v >= q.o]; return { v, hi, lo, su: v >= q.o };
        };
        for (let i = 0; i < N - 4; i++) {
            const x = X(i); if (x < -G || x > W + G) { if (testa > i) continue; } const f = forma(i); if (!f || esci >= 1) continue;
            const r = lisci(cl(esci * 1.5 - (1 - Math.abs(i - (N - 9)) / 14) * .3)), meta1 = Y((f.v + C[i].o) / 2), s = 1 - r, a = 1 - r, x2 = x - r * G * 2.2, sulRame = cl((H * (1 - io(fase(t, .02, .42))) - Y(f.v)) / 60), col = mixC(f.su ? VERDE : ROSSO, BIANCO, sulRame); if (a <= 0) continue;
            const y1 = mix(meta1, Y(Math.max(f.v, C[i].o)), s), y2 = mix(meta1, Y(Math.min(f.v, C[i].o)), s); c.fillStyle = rgb(col, .8 * a); c.fillRect(x2 - .8, mix(meta1, Y(f.hi), s), 1.6, mix(meta1, Y(f.lo), s) - mix(meta1, Y(f.hi), s));
            blocco(c, x2 - bw / 2, y1, bw, Math.max(1.5, y2 - y1), bw * .32 * s, col, a);
        }

        // ---- marchio: dalla posizione al centro a quella nella barra
        const vq = io(fase(sip, .04, T.sipario - .04)), M = meta || { logo: [lx, ly, L], testo: null };
        const arco = Math.sin(Math.PI * vq) * -S * .03, lato = mix(L, M.logo[2], vq), ox = mix(lx, M.logo[0], vq) + arco, oy = mix(ly, M.logo[1], vq);
        const tt = fase(t, T.tess, .5), urto = fase(t, T.vu + .3, .5), batt = 1 + Math.sin(Math.PI * cl(urto * 1.6)) * .035;
        if (t > T.tess) {
            alone(c, ox + lato / 2, oy + lato / 2, lato * 1.9, ORO, .2 * esce(tt) * (1 - vq));
            const an = fase(t, T.vu + .28, .75); if (an > 0 && an < 1) { const r = lato * (.5 + esce(an) * .55), a = (1 - an) * .5; c.strokeStyle = rgb(ORO, a); c.lineWidth = 1.5; tondo(c, ox + lato / 2 - r, oy + lato / 2 - r, r * 2, r * 2, r * .44); c.stroke(); }
        }
        c.save(); c.translate(ox + lato / 2, oy + lato / 2); c.scale(batt, batt); c.translate(-lato / 2, -lato / 2); const s = lato / 64; c.scale(s, s);
        if (t > T.tess) {
            const a = esce(tt), z = mix(.8, 1, mollaFn(tt)); c.save(); c.translate(32, 32); c.scale(z, z); c.translate(-32, -32);
            if (vq < 1) { c.shadowColor = `rgba(0,0,0,${.5 * a * (1 - vq)})`; c.shadowBlur = 34; c.shadowOffsetY = 14; } c.fillStyle = `rgba(110,42,8,${a})`; tondo(c, 0, 0, 64, 64, 14); c.fill(); c.shadowColor = 'transparent';
            const b = c.createLinearGradient(0, 0, 45, 61); b.addColorStop(0, `rgba(216,98,42,${a})`); b.addColorStop(1, `rgba(188,70,16,${a})`); c.fillStyle = b; tondo(c, 0, 0, 64, 61, 14); c.fill(); c.restore();
        }
        c.restore();
        // aste: le quattro candele finali
        const intero = t >= T.vu + .42;
        const base = (x, y) => [ox + lato / 2 + (x - 32.9) * s * batt, oy + lato / 2 + (y - 34.2) * s * batt];
        if (!intero) for (let j = 0; j < 4; j++) {
            const i = N - 4 + j, f = forma(i); if (!f) continue; const A = ASTE[j], m = io(fase(t, T.forma + j * .055, .56)), d = C[i], finale = j < 2 ? BIANCO : ARDESIA, col = mixC(f.su ? VERDE : ROSSO, finale, lisci(cl(m * 1.35 - .25)));
            const [ax, ay] = base(A.x, 21), [bx, by] = base(A.x + 5.2, 45), x = X(i), tY = Y(Math.max(f.v, d.o)), bY = Y(Math.min(f.v, d.o));
            const L1 = mix(x - bw / 2, ax, m), R1 = mix(x + bw / 2, bx, m), t1 = mix(tY, ay, m), b1 = Math.max(t1 + 1.5, mix(bY, by, m)), wt = mix(Y(f.hi), A.su ? ay - A.su * s : ay + 3 * s, m), wb = mix(Y(f.lo), A.giu ? by + A.giu * s : by - 3 * s, m), wx = (L1 + R1) / 2, lw = mix(1.6, 1.6 * s, m);
            alone(c, wx, (t1 + b1) / 2, (b1 - t1) * .9, col, .22 * Math.sin(Math.PI * m));
            c.strokeStyle = rgb(col, 1); c.lineWidth = lw; c.lineCap = m > .5 ? 'round' : 'butt'; c.beginPath(); c.moveTo(wx, wt); c.lineTo(wx, wb); c.stroke();
            blocco(c, L1, t1, R1 - L1, b1 - t1, bw * .32 * (1 - m), col, 1);
        }
        c.save(); c.translate(ox + lato / 2, oy + lato / 2); c.scale(s * batt, s * batt); c.translate(-32.9, -34.2);
        const sp = esce(fase(t, T.vu + .4, .34)) * 2.1;
        if (sp > 0) for (let i = 7; i > 0; i--) { const k = i / 7 * sp; c.save(); c.translate(k * .95, k * .75); [['rgb(126,48,12)', p.m1, 0], ['rgb(5,6,7)', p.m2, 2]].forEach(([col, m, q]) => { c.fillStyle = c.strokeStyle = col; c.lineWidth = 1.8; c.lineCap = 'round'; c.fill(m); c.beginPath(); for (let z = q; z < q + 2; z++) { const A = ASTE[z]; c.moveTo(A.wx, A.su ? 21 : 45); c.lineTo(A.wx, A.su ? 21 - A.su : 45 + A.giu); } c.stroke(); }); c.restore(); }
        for (let j = 0; j < 2; j++) {               // la linea di prezzo scende e risale: disegna la V di ogni M
            const q = io(fase(t, T.vu + j * .1, .32)); if (q <= 0) continue; const d = j * 25, x1 = 14.2 + d, xq = x1 + 10.6 * q;
            c.save(); if (!intero) { c.beginPath(); c.rect(x1 - .2, 10, 10.8 * q + .2, 40); c.clip(); } c.fillStyle = j ? 'rgb(36,40,44)' : '#fff'; c.fill(j ? p.m2 : p.m1); c.restore();
            if (q < 1) alone(c, xq, q < .5 ? 24.7 + q * 2 * 9.2 : 33.9 - (q - .5) * 2 * 9.2, 11, j ? [255, 226, 160] : BIANCO, .95 * Math.sin(Math.PI * Math.min(1, q + .12)));
        }
        if (intero) { c.lineWidth = 1.8; c.lineCap = 'round'; ASTE.forEach((A, j) => { c.strokeStyle = j < 2 ? '#fff' : 'rgb(36,40,44)'; c.beginPath(); if (A.su) { c.moveTo(A.wx, 21); c.lineTo(A.wx, 21 - A.su); } else { c.moveTo(A.wx, 45); c.lineTo(A.wx, 45 + A.giu); } c.stroke(); }); }
        // riflesso: passa una volta, poi ogni due secondi se la pagina tarda
        const tr = t - (T.vu + .5), rf = tr > 0 && vq < .5 ? fase(tr % 2.1, 0, .75) : 0;
        if (rf > 0 && rf < 1) { c.save(); c.translate(.9, 2.2); tondo(c, 0, 0, 64, 61, 14); c.clip(); c.transform(1, 0, -.35, 1, 0, 0); const x = mix(-30, 100, lisci(rf)), gr = c.createLinearGradient(x, 0, x + 26, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(x, -2, 26, 70); c.restore(); }
        c.restore();

        // ---- linea del prezzo in tempo reale
        if (prezzo && esci < 1) { const a = cl(1 - esci * 2) * lisci(fase(t, .05, .3)), [x, y, su] = prezzo, col = su ? VERDE : ROSSO; c.strokeStyle = rgb(col, .55 * a); c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.setLineDash([]); alone(c, x, y, 30, col, .55 * a); c.fillStyle = rgb(INK, a); c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }

        // ---- nome: ogni lettera sale da dietro una linea, poi il nome vola accanto al logo
        if (t > T.nome) {
            const corpo = cl(S * .062, 22, 32), nx = cx - NOME.w * corpo / 2000, ny = ly + L + corpo * 1.75, D = M.testo || [nx, ny, corpo], f = mix(corpo, D[2], vq);
            // rispetto al logo il nome prima scivola a destra, poi sale al suo fianco: non gli passa mai sopra
            const kx = lisci(cl(vq * 1.9)), ky = lisci(cl(vq * 1.9 - .75)), x = ox + mix((nx - lx) / L, (D[0] - M.logo[0]) / M.logo[2], kx) * lato, y = oy + mix((ny - ly) / L, (D[1] - M.logo[1]) / M.logo[2], ky) * lato;
            c.save(); c.translate(x, y); c.scale(f / 1000, f / 1000); if (t < T.nome + .85) { c.beginPath(); c.rect(-100, -900, NOME.w + 200, 1160); c.clip(); }
            p.nome.forEach(([gx, d], i) => { const q = esce5(fase(t, T.nome + i * .022, .52)); if (q <= 0) return; c.save(); c.translate(gx, (1 - q) * 1000); c.fillStyle = rgb(INK, cl(q * 1.6)); c.fill(d); c.restore(); }); c.restore();
        }
    }

    function avvia(canvas, W, H, dpr, quandoFinito, quandoApre, scuro) {
        tema(scuro);
        const c = canvas.getContext('2d'), raf = (typeof requestAnimationFrame === 'function') ? f => requestAnimationFrame(f) : f => setTimeout(() => f(performance.now()), 16);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); let t0 = null, volo = Infinity, meta = null, salta = 0, ultimo = 0, apre = null;
        function giro() {
            const ora = performance.now(); if (t0 == null) { t0 = ora; ultimo = ora; } const dt = ora - ultimo; ultimo = ora; if (dt > 120) t0 += dt - 32;      // un'attesa del sistema non fa saltare la scena
            const t = (ora - t0) / 1000 + salta; if (meta && volo === Infinity) { volo = Math.max(T.volo, t); apre = volo; }
            c.setTransform(dpr, 0, 0, dpr, 0, 0); disegna(c, W, H, t, volo, meta);
            if (apre != null && t >= apre) { apre = null; quandoApre(); }
            if (t > volo + T.sipario + .14) { quandoFinito(); return; } raf(giro);
        }
        raf(giro);
        return { pronta: m => { meta = m; }, salta: () => { const t = (performance.now() - t0) / 1000 + salta; if (t0 != null && t < T.volo - .1) salta += T.volo - .1 - t; } };
    }
    if (typeof document === 'undefined') {
        let S = null, inAttesa = null; self.onmessage = e => { const d = e.data; if (d.canvas) { S = avvia(d.canvas, d.W, d.H, d.dpr, () => self.postMessage('fine'), () => self.postMessage('apre'), d.scuro); if (inAttesa) S.pronta(inAttesa); } else if (d.meta) { if (S) S.pronta(d.meta); else inAttesa = d.meta; } else if (d.salta && S) S.salta(); };
    } else window.introScena = { avvia, disegna, T, tema };
})();
