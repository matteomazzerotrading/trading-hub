// fv_ext_segnali.mjs — estrae da fv_ext.json (1,6 MB, oltre 2.700 società) solo quelle con un segnale TBO recente,
// in fv_ext_segnali.json (pochi KB). La home e la lista dei segnali usano questo file: il sito scarica fv_ext.json
// intero solo quando serve davvero (ricerca, mappa, laboratorio). Gira dopo i segnali, nel workflow Compute Patterns.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const leggi = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { return null; } };
const sig = leggi('tbo_signals.json'), ext = (leggi('fv_ext.json') || {}).titoli || {}, data = leggi('data.json') || {};
const db = data.db || {}, aliases = data.aliases || {};
// stessa chiave del sito (chiaveExt in index.html)
const chiave = (tv, sym) => { if (sym && sym.includes('.')) return sym; const t = String(tv || '').split(':')[1] || ''; return (db[t] && !db[t].ext) || aliases[t] ? t + '.US' : t; };
const out = {};
for (const r of (sig && sig.segnali) || []) {
  if (!r.ext) continue;
  const k = chiave(r.tv, r.t);
  if (ext[k]) out[k] = ext[k];
}
fs.writeFileSync(path.join(ROOT, 'fv_ext_segnali.json'), JSON.stringify({ aggiornato: new Date().toISOString(), titoli: out }) + '\n');
console.log(`fv_ext_segnali.json: ${Object.keys(out).length} società.`);
