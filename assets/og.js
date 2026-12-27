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
            background: radial-gradient(900px 520px at 88% -10%, rgba(217,174,87,.20), transparent 60%), radial-gradient(800px 600px at -10% 120%, rgba(48,92,140,.35), transparent 60%), #0B1520;
            color: #F4F6F9; font-family: 'IBM Plex Sans', sans-serif; display: flex; flex-direction: column; }
        #og-card .marchio { display: flex; align-items: center; gap: 14px; font-size: 26px; color: #C3CEDA; }
        #og-card .tk { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; background: #D9AE57; color: #1b1407; border-radius: 10px; padding: 6px 12px; font-size: 26px; letter-spacing: .01em; }
        #og-card .etich { font-size: 26px; color: #D9AE57; font-weight: 600; }
        #og-card .quando { font-size: 24px; color: #8FA0B2; margin-top: 6px; }
        #og-card h1 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; letter-spacing: -0.025em; line-height: 1.06; margin: 0; color: #fff; }
        #og-card .piede { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; font-size: 24px; color: #8FA0B2; }
        #og-card .piede b { color: #E9EEF3; font-weight: 600; }
        #og-card .su { color: #4CC38A; } #og-card .giu { color: #F0716A; }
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
            const pts = S.map((p, k) => `${(k / (S.length - 1) * W).toFixed(1)},${(6 + (1 - (p.i - lo) / (hi - lo || 1)) * (H - 12)).toFixed(1)}`).join(' ');
            const y100 = 6 + (1 - (100 - lo) / (hi - lo || 1)) * (H - 12);
            const inizio = S[0].d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
            card.innerHTML = `<div class="marchio"><span class="tk">${esc(window.nomeMM ? window.nomeMM() : 'MM 40')}</span><span>L'indice del mio portafoglio personale</span></div>
                <div style="display:flex; align-items:baseline; gap:28px; margin-top:30px;">
                    <h1 style="font-size:150px; font-variant-numeric: tabular-nums;">${num(ult.i)}</h1>
                    <div style="font-size:30px; line-height:1.5;"><div class="${ytd >= 0 ? 'su' : 'giu'}">${pct(ytd)} <span style="color:#8FA0B2">da inizio anno</span></div>
                    <div class="${giorno >= 0 ? 'su' : 'giu'}">${pct(giorno)} <span style="color:#8FA0B2">nell'ultima seduta</span></div></div>
                </div>
                <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="margin-top:18px; overflow:visible;">
                    ${y100 > 0 && y100 < H ? `<line x1="0" x2="${W}" y1="${y100.toFixed(1)}" y2="${y100.toFixed(1)}" stroke="rgba(148,178,209,.35)" stroke-dasharray="4 8"/>` : ''}
                    <polyline points="${pts}" fill="none" stroke="#D9AE57" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>
                ${piede(`In euro · base 100 a ${esc(inizio)} · ${pct(tot)} dall'inizio`)}`;
        } else card.innerHTML = `<h1 style="font-size:90px;">MM 40</h1>${piede('')}`;
    } else if (tipo === 'titoli') {
        card.innerHTML = `<div class="etich">Scheda del titolo</div><div class="quando">Oltre 3.000 azioni seguite ogni giorno</div>
            <h1 style="font-size:96px; margin-top:44px;">Fair value, segnali<br>e quadro del titolo</h1>${piede('Prezzo, pavimento e valore di mercato aggiornati ogni sera')}`;
    } else {
        card.innerHTML = `<div class="marchio"><span class="tk">MM</span><span>Trading Hub</span></div>
            <h1 style="font-size:118px; margin-top:52px;">Matteo Mazzero</h1>
            <div style="font-size:38px; color:#C3CEDA; margin-top:22px; line-height:1.35;">Le notizie dei mercati, il mio portafoglio reale<br>e il fair value di oltre 3.000 azioni</div>
            ${piede('matteomazzerotrading.github.io/trading-hub')}`;
    }
    try { await document.fonts.ready; } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
    if (tipo === 'oggi') adatta(card.querySelector('h1'), 84, 48);
    window.__ogPronto = true;
})();
