/* Glossario: tocca una parola con la sottolineatura a puntini (data-gl="chiave" o più chiavi separate da virgola) e
   compare una spiegazione di due righe. Le stesse voci, più estese, sono nella pagina Metodo. */
(function () {
    const G = {
        twrr: ['TWRR, rendimento ponderato per il tempo', 'Misura le scelte di investimento senza farsi influenzare da quando e quanto si versa o si preleva. È il rendimento giusto per confrontarsi con un indice o con un fondo.'],
        mwrr: ['MWRR, rendimento ponderato per il capitale', 'Tiene conto anche dei momenti in cui sono entrati o usciti soldi: dice quanto ha reso il denaro così come è stato investito davvero.'],
        semplice: ['Rendimento semplice', 'Guadagno diviso capitale versato. È il più intuitivo, ma con versamenti fatti in momenti diversi può ingannare.'],
        ytd: ['YTD', 'Year to date: dall\'ultima chiusura dell\'anno scorso a oggi.'],
        mm40: ['MM 40', 'L\'indice del mio portafoglio personale: parte da 100 a marzo 2025 e si muove solo con il rendimento (TWRR), in euro. Non è uno strumento acquistabile.'],
        drawdown: ['Perdita massima dal picco', 'Il calo più ampio dal punto più alto raggiunto fino al punto più basso successivo, nel periodo scelto. Dice quanto si è sofferto nel momento peggiore.'],
        volatilita: ['Volatilità annua', 'Quanto oscillano di solito i rendimenti giornalieri, riportato su un anno. Più è alta, più il percorso è accidentato, anche se il risultato finale è lo stesso.'],
        fv: ['Fair value', 'Una stima di quanto vale un\'azienda in base ai flussi di cassa già prodotti, senza previsioni. Non dice quando o se il prezzo ci arriverà.'],
        pavimento: ['Fair value pavimento', 'Quanto vale l\'azienda se da oggi non crescesse più in termini reali. È la stima principale e la più prudente.'],
        fvmercato: ['Fair value di mercato', 'Quanto vale l\'azienda se cresce come l\'economia nel lungo periodo. Sopra questa soglia il prezzo chiede più crescita di un\'azienda media.'],
        fvstorico: ['Fair value storico', 'Il prezzo che avrebbe oggi il titolo se il mercato lo pagasse come ha fatto in media negli ultimi dieci anni, rispetto al suo free cash flow.'],
        potenziale: ['Potenziale', 'Quanto dovrebbe salire (+) o scendere (−) il prezzo per arrivare al fair value più prudente.'],
        fcf: ['Free cash flow', 'La cassa che l\'azienda genera dopo aver pagato le spese e gli investimenti: quella che resta per azionisti e creditori.'],
        tbo: ['TBO Strategy', 'La mia strategia a regole fisse: segnali "Compra" e "Chiusa all\'80%" calcolati ogni sera su oltre 3.000 titoli. Le regole sono private, il track record è pubblico.'],
        momentum: ['Momentum 12-1', 'Il rendimento degli ultimi 12 mesi escluso l\'ultimo. I titoli che sono saliti di più tendono, come gruppo, a continuare per qualche mese.'],
        stacco: ['Data di stacco', 'Il giorno in cui il titolo inizia a trattare senza il dividendo: per riceverlo bisogna averlo in portafoglio il giorno prima.'],
        pagamento: ['Data di pagamento', 'Il giorno in cui il dividendo arriva sul conto, di solito qualche giorno o settimana dopo lo stacco.'],
        cedola: ['Cedola', 'L\'interesse che un\'obbligazione paga, di solito una o due volte l\'anno, in percentuale del valore nominale.'],
        pac: ['PAC, piano di accumulo', 'Un investimento a rate fisse, per esempio ogni mese, in uno o più fondi o ETF: si compra a prezzi diversi nel tempo.'],
        spread: ['Spread BTP-Bund', 'La differenza tra il rendimento del BTP a 10 anni e quello del Bund tedesco, in centesimi di punto. Più è alto, più l\'Italia paga rispetto alla Germania per indebitarsi.'],
        curva: ['Curva dei rendimenti', 'Quanto rendono i titoli di Stato alle varie scadenze. Di solito sale: prestare soldi più a lungo richiede un premio.'],
        duration: ['Duration', 'La durata media dei pagamenti di un\'obbligazione. Più è alta, più il prezzo si muove quando cambiano i tassi.'],
        ter: ['TER, costo annuo', 'La spesa annua di un fondo in percentuale di quanto si investe. È già trattenuta ogni giorno dal valore della quota.'],
        lordo: ['Importo lordo', 'Prima delle tasse: sui dividendi e sulle cedole in Italia si paga di norma il 26%, il 12,5% sui titoli di Stato.']
    };
    let pop = null, aperto = null;
    function chiudi() { if (pop) { pop.classList.remove('aperto'); aperto = null; } }
    function apri(el) {
        const chiavi = String(el.dataset.gl || '').split(',').map(s => s.trim()).filter(k => G[k]);
        if (!chiavi.length) return;
        if (aperto === el) return chiudi();
        if (!pop) { pop = document.createElement('div'); pop.className = 'gl-pop'; pop.setAttribute('role', 'dialog'); }
        // dentro una scheda aperta (dialog in primo piano) il riquadro va nella scheda, altrimenti resterebbe sotto
        const box = el.closest('dialog[open]') || document.body;
        if (pop.parentNode !== box) box.appendChild(pop);
        pop.classList.toggle('in-scheda', box !== document.body);
        const e = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
        pop.innerHTML = chiavi.map(k => `<div class="gl-voce"><b>${e(G[k][0])}</b><p>${e(G[k][1])}</p></div>`).join('')
            + '<a class="gl-piu" href="metodo.html">Come calcolo i numeri del sito</a>';
        pop.setAttribute('aria-label', G[chiavi[0]][0]);
        pop.classList.add('aperto'); aperto = el;
        const mobile = matchMedia('(max-width: 700px)').matches;
        if (mobile) { pop.style.left = pop.style.top = ''; pop.classList.add('basso'); return; }
        pop.classList.remove('basso');
        const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        const lim = box === document.body ? { left: 0, right: innerWidth, top: 0, bottom: innerHeight } : box.getBoundingClientRect();
        let x = Math.min(Math.max(lim.left + 12, r.left + r.width / 2 - w / 2), lim.right - w - 12), y = r.bottom + 8;
        if (y + h > lim.bottom - 12) y = Math.max(lim.top + 12, r.top - h - 8);
        // un contenitore con transform sposta l'origine del position: fixed
        if (box !== document.body && getComputedStyle(box).transform !== 'none') { const b = box.getBoundingClientRect(); x -= b.left; y -= b.top; }
        pop.style.left = x + 'px'; pop.style.top = y + 'px';
    }
    document.addEventListener('click', ev => {
        const el = ev.target.closest('[data-gl]');
        if (el) { ev.preventDefault(); ev.stopPropagation(); apri(el); return; }
        if (pop && !ev.target.closest('.gl-pop')) chiudi();
    }, true);
    document.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') chiudi();
        const el = ev.target.closest && ev.target.closest('[data-gl]');
        if (el && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); apri(el); }
    });
    addEventListener('scroll', chiudi, { passive: true });
    document.addEventListener('close', chiudi, true);      // si chiude con la scheda
    // rende focalizzabili con la tastiera i termini aggiunti dopo (schede che si ridisegnano)
    const prepara = root => (root.querySelectorAll ? root.querySelectorAll('[data-gl]:not([tabindex])') : []).forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'button'); });
    prepara(document);
    new MutationObserver(rr => rr.forEach(r => r.addedNodes.forEach(n => n.nodeType === 1 && prepara(n)))).observe(document.body, { childList: true, subtree: true });
    window.GLOSSARIO = G;
})();
