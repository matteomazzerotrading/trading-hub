/* Immagini di anteprima per la condivisione (1200×630). Si apre index.html con #og-oggi, #og-mm40, #og-sito o
   #og-titoli: questo file disegna la scheda con i dati del sito e segna window.__ogPronto quando è finita.
   Il workflow "Immagini di anteprima" la fotografa con un browser e salva le immagini nella cartella og/. */
(async function () {
    const tipo = location.hash.replace('#og-', '');
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const num = (v, d = 2) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
    const pct = v => (v >= 0 ? '+' : '−') + num(Math.abs(v * 100), 1) + '%';
    const attendi = async (f, ms = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const x = f(); if (x) return x; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return null; };
    document.documentElement.classList.add('og-modo');
    const st = document.createElement('style');
    st.textContent = `
        html.og-modo, html.og-modo body { width: 1200px; height: 630px; overflow: hidden !important; }
        html.og-modo body > *:not(#og-card) { display: none !important; }
        #og-card { position: fixed; inset: 0; width: 1200px; height: 630px; box-sizing: border-box; padding: 64px 72px 56px; z-index: 99999; overflow: hidden;
            background: #D3D6D9; border-bottom: 16px solid #C24A12;
            color: #17191B; font-family: 'IBM Plex Sans', sans-serif; display: flex; flex-direction: column; }
        #og-card .marchio { display: flex; align-items: center; gap: 14px; font-size: 26px; color: #2F3337; }
        #og-card .tk { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; background: #C24A12; color: #fff; border-radius: 10px; padding: 6px 12px; font-size: 26px; letter-spacing: .01em; }
        #og-card .etich { font-size: 26px; color: #A53C0B; font-weight: 600; }
        #og-card .quando { font-size: 24px; color: #4A4F54; margin-top: 6px; }
        #og-card h1 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; letter-spacing: -0.025em; line-height: 1.06; margin: 0; color: #17191B; }
        #og-card .piede { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; font-size: 24px; color: #4A4F54; }
        #og-card .piede b { color: #17191B; font-weight: 600; }
        #og-card .su { color: #08623F; } #og-card .giu { color: #9E143A; }
        #og-card svg { display: block; }`;
    document.head.appendChild(st);
    const card = document.createElement('div'); card.id = 'og-card'; document.body.appendChild(card);
    const piede = (sx) => `<div class="piede"><span>${sx}</span><span><b>Matteo Mazzero</b> · Trading Hub</span></div>`;
    const adatta = (el, max, min) => { let s = max; el.style.fontSize = s + 'px'; while (s > min && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)) { s -= 2; el.style.fontSize = s + 'px'; } };

    if (tipo === 'oggi') {
        const R = await fetch('riassunto.json?v=' + Date.now()).then(r => r.json()).catch(() => null);
        const d = R && R.aggiornato ? new Date(R.aggiornato) : new Date();
        const quando = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) + (R && R.momento ? ' · ' + R.momento.charAt(0).toLowerCase() + R.momento.slice(1) : '');
        card.innerHTML = `<div class="etich">Il punto sui mercati</div><div class="quando">${esc(quando)}</div>
            <h1 style="margin-top:34px; height:330px; overflow:hidden;">${esc(R && R.titolo || 'Le notizie dei mercati, aggiornate più volte al giorno')}</h1>
            ${piede('Notizie e fonti sul sito')}`;
        adatta(card.querySelector('h1'), 84, 48);
    } else if (tipo === 'mm40') {
        const S = await attendi(() => { const s = window.serieMM && window.serieMM(); return s && s.length > 20 && typeof benchDati !== 'undefined' && benchDati ? s : null; });
        if (S) {
            const ult = S[S.length - 1], anno = String(ult.d.getFullYear());
            const ini = [...S].reverse().find(p => p.iso < anno + '-01-01') || S[0];
            const ytd = ult.i / ini.i - 1, tot = ult.i / 100 - 1, giorno = ult.i / S[S.length - 2].i - 1;
            const lo = Math.min(...S.map(p => p.i)), hi = Math.max(...S.map(p => p.i)), W = 1056, H = 170;
            const passo = Math.max(1, Math.round(S.length / 70)), R = S.filter((p, k) => (S.length - 1 - k) % passo === 0);
            const pts = R.map((p, k) => `${(k / (R.length - 1) * W).toFixed(1)},${(6 + (1 - (p.i - lo) / (hi - lo || 1)) * (H - 12)).toFixed(1)}`).join(' ');
            const y100 = 6 + (1 - (100 - lo) / (hi - lo || 1)) * (H - 12);
            const inizio = S[0].d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
            card.innerHTML = `<div class="marchio"><span class="tk">${esc(window.nomeMM ? window.nomeMM() : 'MM 40')}</span><span>L'indice del mio portafoglio personale</span></div>
                <div style="display:flex; align-items:baseline; gap:28px; margin-top:30px;">
                    <h1 style="font-size:150px; font-variant-numeric: tabular-nums;">${num(ult.i)}</h1>
                    <div style="font-size:30px; line-height:1.5;"><div class="${ytd >= 0 ? 'su' : 'giu'}">${pct(ytd)} <span style="color:#4A4F54">da inizio anno</span></div>
                    <div class="${giorno >= 0 ? 'su' : 'giu'}">${pct(giorno)} <span style="color:#4A4F54">nell'ultima seduta</span></div></div>
                </div>
                <svg width="${W + 26}" height="${H + 14}" viewBox="0 0 ${W + 26} ${H + 14}" style="margin-top:18px; overflow:visible;">
                    <polyline points="${pts}" fill="none" stroke="#17191B" stroke-opacity=".16" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 9)"/><polyline points="${pts}" fill="none" stroke="#C24A12" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>
                ${piede(`In euro · base 100 a ${esc(inizio)} · ${pct(tot)} dall'inizio`)}`;
        } else card.innerHTML = `<h1 style="font-size:90px;">MM 40</h1>${piede('')}`;
    } else if (tipo === 'titoli') {
        card.innerHTML = `<div class="etich">Scheda del titolo</div><div class="quando">Oltre 3.000 azioni seguite ogni giorno</div>
            <h1 style="font-size:96px; margin-top:44px;">Fair value, segnali<br>e quadro del titolo</h1>${piede('Prezzo, pavimento e valore di mercato aggiornati ogni sera')}`;
    } else {
        card.innerHTML = `<div class="marchio"><span class="tk">MM</span><span>Trading Hub</span></div>
            <h1 style="font-size:104px; margin-top:92px;">Matteo Mazzero</h1>
            <img src="icons/icon-512-v3.png" width="232" height="232" alt="" style="position:absolute; right:72px; top:64px;">
            <div style="font-size:38px; color:#2F3337; margin-top:22px; line-height:1.35;">Le notizie dei mercati, il mio portafoglio reale<br>e il fair value di oltre 3.000 azioni</div>
            ${piede('matteomazzerotrading.github.io/trading-hub')}`;
    }
    try { await document.fonts.ready; } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
    if (tipo === 'oggi') adatta(card.querySelector('h1'), 84, 48);
    window.__ogPronto = true;
})();
