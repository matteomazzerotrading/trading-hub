// telegram_riassunto.mjs — pubblica sul canale Telegram "Il punto sui mercati" una volta al giorno: il riassunto
// delle 18:13 ("Dopo la chiusura europea"), con il link al sito. Parte dal workflow Riassunto su Telegram quando
// cambia riassunto.json. Il giorno già pubblicato è in riassunto_inviato.json, così nessun riassunto parte due volte.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://matteomazzerotrading.github.io/trading-hub/';
const MOMENTO = 'Dopo la chiusura europea';
const TOKEN = process.env.TELEGRAM_BOT_TOKEN, CHAT = process.env.TELEGRAM_CHAT_ID;
const leggi = (f, def) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { return def; } };
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const R = leggi('riassunto.json', null);
if (!R || !R.titolo) { console.log('Nessun riassunto.'); process.exit(0); }
if (R.momento !== MOMENTO && !process.env.FORZA) { console.log(`Riassunto "${R.momento}": si pubblica solo quello delle 18.`); process.exit(0); }
const giorno = String(R.aggiornato || '').slice(0, 10);
const stato = leggi('riassunto_inviato.json', {});
if (stato.giorno === giorno && !process.env.FORZA) { console.log(`Riassunto del ${giorno} già pubblicato.`); process.exit(0); }

const notizie = (R.notizie || []).slice(0, 5).map(n => {
  const f = (n.fonti || []).find(x => /^https:\/\//.test(x.url || ''));
  return `• ${esc(n.testo)}${f ? ` (<a href="${esc(f.url)}">${esc(f.nome || 'fonte')}</a>)` : ''}`;
});
let testo = `📰 <b>Il punto sui mercati</b>\n\n<b>${esc(R.titolo)}</b>\n\n${esc(R.testo)}\n\n${notizie.join('\n\n')}\n\n`
  + `<i>Contenuto generato automaticamente dalle notizie disponibili online. Non è un consiglio d'investimento.</i>\n<a href="${SITE}">Tutto sul sito</a>`;
if (testo.length > 4000) testo = testo.slice(0, 3990) + '…';

if (!TOKEN || !CHAT || process.env.TELEGRAM_SOLO_REGISTRA) { console.log('Segreti Telegram non impostati o solo prova:\n' + testo); process.exit(0); }
const base = process.env.TELEGRAM_API || 'https://api.telegram.org';
let risposta = null;
for (let t = 1; t <= 3 && !(risposta && risposta.ok); t++) {
  try {
    const r = await fetch(`${base}/bot${TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ chat_id: CHAT, text: testo, parse_mode: 'HTML', disable_web_page_preview: true }) });
    risposta = await r.json();
    if (!risposta.ok) { console.error('Telegram ha rifiutato il messaggio:', risposta.description); process.exit(1); }
  } catch (e) { console.warn(`Tentativo ${t}: Telegram non raggiungibile`); await new Promise(ok => setTimeout(ok, 5000 * t)); }
}
if (!(risposta && risposta.ok)) { console.log('Telegram non raggiungibile: si riprova al prossimo aggiornamento del riassunto.'); process.exit(0); }
fs.writeFileSync(path.join(ROOT, 'riassunto_inviato.json'), JSON.stringify({ giorno, inviato: new Date().toISOString() }) + '\n');
console.log(`Riassunto del ${giorno} pubblicato sul canale.`);
