// La vista privata del portafoglio. Il sito pubblica importi e quantità solo cifrati (privato/*.enc.json): li apre
// soltanto un dispositivo la cui chiave pubblica è stata autorizzata in privato/chiavi.json.
// La chiave privata nasce qui, è marcata come non esportabile e resta nel browser di questo dispositivo: non viene mai
// inviata né mostrata. I dati aperti stanno solo in memoria e spariscono chiudendo l'app.
(function () {
    'use strict';
    const S = window.crypto && crypto.subtle, btn = document.getElementById('occhio'), badge = document.getElementById('port-updated-badge');
    if (!S || !window.indexedDB || !btn) return;
    const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), da64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), utf = s => new TextEncoder().encode(s);
    const magazzino = (modo, f) => new Promise((si, no) => { const r = indexedDB.open('mm-privato', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction('k', modo), q = f(t.objectStore('k')); t.oncomplete = () => { d.close(); si(q.result); }; t.onabort = t.onerror = () => { d.close(); no(t.error); }; }; });
    const EC = { name: 'ECDH', namedCurve: 'P-256' };
    async function nuova() {
        const k = await S.generateKey(EC, false, ['deriveBits']), pub = b64(await S.exportKey('raw', k.publicKey)), io = { priv: k.privateKey, pub };
        await magazzino('readwrite', s => s.put(io, 'io')); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); return io;
    }
    const impronta = async pub => b64(await S.digest('SHA-256', utf(pub))).slice(0, 12);
    async function apri(B, io, id) {
        const x = (B.buste || []).find(y => y.id === id); if (!x) return null; const epk = da64(x.epk), aad = utf(B.nome);
        const seg = await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', epk, EC, false, []) }, io.priv, 256);
        const kek = await S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: epk, info: utf('trading-hub/privato') }, await S.importKey('raw', seg, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const ck = await S.importKey('raw', await S.decrypt({ name: 'AES-GCM', iv: da64(x.iv), additionalData: aad }, kek, da64(x.d)), 'AES-GCM', false, ['decrypt']);
        return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: da64(B.dati.iv), additionalData: aad }, ck, da64(B.dati.d))));
    }

    // Impronta o volto: una credenziale WebAuthn del dispositivo. Il dato biometrico resta al sistema operativo, qui arriva
    // solo l'esito. Con lo sblocco attivo gli importi si chiudono anche dopo un minuto con l'app in secondo piano.
    let bio = null; const caso = () => crypto.getRandomValues(new Uint8Array(32));
    const bioCe = async () => { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (_) { return false; } };
    async function bioAttiva() {
        const c = await navigator.credentials.create({ publicKey: { challenge: caso(), rp: { name: 'Matteo Mazzero' }, user: { id: caso(), name: 'Vista privata', displayName: 'Vista privata' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'discouraged', userVerification: 'required' }, timeout: 60000 } });
        const x = { id: c.rawId }; if (!(await bioChiedi(x))) throw new Error('verifica'); await magazzino('readwrite', s => s.put(x, 'bio')); bio = x;
    }
    async function bioChiedi(x) {
        const c = await navigator.credentials.get({ publicKey: { challenge: caso(), allowCredentials: [{ type: 'public-key', id: x.id, transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
        return !!c && !!(new Uint8Array(c.response.authenticatorData)[32] & 4);          // bit UV: la persona è stata riconosciuta
    }

    let io = null, id = null, aperta = false, pubblici = null, buste = null, attesa = false;
    async function scarica() { const B = await Promise.all(['portfolio', 'pac'].map(n => fetchJson('privato/' + n + '.enc.json'))); return B.every(b => b && (b.buste || []).some(y => y.id === id)) ? B : null; }
    const OCCHIO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>';
    function pulsante() { btn.hidden = !buste; btn.setAttribute('aria-pressed', aperta); btn.innerHTML = OCCHIO + (aperta ? '' : '<path d="M4 20L20 4"/>') + '</svg>' + (aperta ? 'Nascondi importi' : 'Mostra importi'); }
    // cambia i dati sotto la pagina e ridisegna tutto quello che ne dipende
    function ridisegna() {
        portLive = null; portLivePrec = null; calDiv = null; divProiezioneFatta = false; riskFatto = false; document.body.classList.toggle('vista-privata', aperta); pulsante();
        for (const f of [renderPortfolio, renderPerfChart, renderDiario, loadRiassunto, () => window.posizioni && posizioni()]) { try { const r = f(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
        const d = document.getElementById('div-box'); if (d && d.open) { proiezioneDividendi(); caricaCalDiv(); }
        aggiornaPortLive();
    }
    async function mostra() {
        if (aperta || attesa || !buste || !portfolioData) return; attesa = true;
        try {
            if (bio) { let si = false; try { si = await bioChiedi(bio); } catch (_) {} if (!si) { showToast('Sblocco annullato: gli importi restano nascosti.'); return; } }
            const [P, C] = await Promise.all(buste.map(b => apri(b, io, id))); if (!P || !C) return;
            pubblici = [portfolioData, pacData]; portfolioData = P; pacData = C; aperta = true; if (!bio) try { sessionStorage.setItem('mm_occhio', '1'); } catch (_) {} ridisegna();
        } catch (_) { showToast('Non riesco ad aprire i dati su questo dispositivo.'); } finally { attesa = false; }
    }
    function nascondi() { if (!aperta) return; [portfolioData, pacData] = pubblici; aperta = false; try { sessionStorage.removeItem('mm_occhio'); } catch (_) {} ridisegna(); }
    btn.addEventListener('click', async () => {
        if (aperta) { nascondi(); return; } await mostra();
        // la prima volta si propone lo sblocco con impronta
        let gia = '1'; try { gia = localStorage.getItem('mm_bio_chiesto'); localStorage.setItem('mm_bio_chiesto', '1'); } catch (_) {} if (aperta && !bio && !gia && await bioCe()) finestra();
    });
    let viaDa = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) viaDa = Date.now(); else if (bio && aperta && viaDa && Date.now() - viaDa > 60000) nascondi(); });

    // autorizzare un dispositivo: si apre da #privato oppure toccando cinque volte la data di aggiornamento
    async function finestra() {
        let d = document.getElementById('priv-dlg'); if (!d) { d = document.createElement('dialog'); d.id = 'priv-dlg'; d.className = 'priv-dlg'; d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-chiudi]')) d.close(); }); document.body.appendChild(d); }
        const vai = async () => {
            const fine = '<button type="button" class="sch-btn" data-chiudi>Chiudi</button>';
            if (!io) { d.innerHTML = `<h2>Vista privata</h2><p>Gli importi del portafoglio si aprono solo sui dispositivi autorizzati. Questo non lo è.</p><p>Per chiedere l'autorizzazione serve una chiave, creata qui e legata a questo dispositivo.</p><div><button type="button" class="sch-btn" data-crea>Crea la chiave</button>${fine}</div>`; d.querySelector('[data-crea]').onclick = async () => { try { io = await nuova(); id = await impronta(io.pub); await vai(); } catch (_) { showToast('Questo browser non permette di conservare la chiave.'); } }; }
            else if (buste) {
                const ce = bio || await bioCe();
                d.innerHTML = `<h2>${bio ? 'Sblocco con impronta attivo' : 'Dispositivo autorizzato'}</h2><p>${bio ? 'Per mostrare gli importi il telefono chiede impronta, volto o codice di sblocco. Si nascondono chiudendo l\'app o dopo un minuto in secondo piano.' : ce ? 'Vuoi chiedere impronta o volto ogni volta che mostri gli importi?' : 'Questo dispositivo non ha impronta, volto o codice di sblocco da usare.'}</p><p>Codice di controllo della chiave: <strong>${id}</strong></p><div>${ce ? `<button type="button" class="sch-btn" data-bio>${bio ? 'Disattiva' : 'Attiva impronta o volto'}</button>` : ''}${fine}</div>`;
                const b = d.querySelector('[data-bio]'); if (b) b.onclick = async () => {
                    b.disabled = true;
                    try { if (bio) { if (!(await bioChiedi(bio))) throw 0; await magazzino('readwrite', s => s.delete('bio')); bio = null; } else { await bioAttiva(); try { sessionStorage.removeItem('mm_occhio'); } catch (_) {} } await vai(); }
                    catch (_) { b.disabled = false; showToast('Riconoscimento non riuscito: niente è cambiato.'); }
                };
            }
            else { d.innerHTML = `<h2>In attesa di autorizzazione</h2><p>Questo è il codice pubblico del dispositivo. Non permette di aprire nulla: serve solo ad autorizzarlo.</p><code>${io.pub}</code><div><button type="button" class="sch-btn" data-copia>Copia il codice</button>${fine}</div>`; d.querySelector('[data-copia]').onclick = async () => { try { await navigator.clipboard.writeText(io.pub); showToast('Codice copiato'); } catch (_) { getSelection().selectAllChildren(d.querySelector('code')); } }; }
        };
        await vai(); if (!d.open) d.showModal();
    }
    let tocchi = 0, ult = 0; if (badge) badge.addEventListener('click', () => { const t = Date.now(); tocchi = t - ult < 600 ? tocchi + 1 : 1; ult = t; if (tocchi >= 5) { tocchi = 0; finestra(); } });
    const hash = () => { if (location.hash === '#privato') { history.replaceState(null, '', '#portafoglio'); mostraVista('portafoglio'); finestra(); } };
    addEventListener('hashchange', hash);

    (async () => {
        try { io = (await magazzino('readonly', s => s.get('io'))) || null; bio = (await magazzino('readonly', s => s.get('bio'))) || null; } catch (_) {}
        if (io) { id = await impronta(io.pub); buste = await scarica(); pulsante(); for (let i = 0; i < 80 && !portfolioData; i++) await new Promise(r => setTimeout(r, 150)); let v = null; try { v = sessionStorage.getItem('mm_occhio'); } catch (_) {} if (v && buste && !bio) mostra(); }
    })();
    hash();
})();
