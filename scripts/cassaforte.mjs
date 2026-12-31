// cassaforte.mjs — i dati del portafoglio con gli importi stanno nel repository solo cifrati (privato/*.enc.json);
// sul sito vanno le versioni senza importi né quantità: portafoglio.json e piani.json (scripts/pubblico.mjs).
//
// Busta: i dati sono cifrati con AES-256-GCM e una chiave usa e getta; quella chiave è chiusa una volta per ogni
// destinatario di privato/chiavi.json (ECDH P-256 + HKDF-SHA256 + AES-GCM). In chiavi.json ci sono solo chiavi
// PUBBLICHE: servono a chiudere, non ad aprire. Le private stanno sui dispositivi autorizzati (assets/privato.js) e
// nelle automazioni.
//
//   node scripts/cassaforte.mjs apri [portfolio] [pac]     → scrive portfolio.json e pac.json in chiaro (ignorati da git)
//   node scripts/cassaforte.mjs chiudi [portfolio] [pac]   → li richiude in privato/ e rigenera i file pubblici
//   node scripts/cassaforte.mjs risigilla                  → richiude per i destinatari attuali di chiavi.json
//   node scripts/cassaforte.mjs chiave                     → stampa la chiave pubblica di chi sta eseguendo
// Chi apre: CASSAFORTE_CHIAVE (chiave privata, base64url) oppure CASSAFORTE_SEME (segreto da cui derivarla, nei workflow).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cambiCarico, pubblica } from './pubblico.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DIR = path.join(ROOT, 'privato'), CHIAVI = path.join(DIR, 'chiavi.json');
const NOMI = ['portfolio', 'pac'], busta = n => path.join(DIR, n + '.enc.json'), chiaro = n => path.join(ROOT, n + '.json');
const b64 = b => Buffer.from(b).toString('base64url'), da64 = s => Buffer.from(s, 'base64url');

function mia() {
  const e = crypto.createECDH('prime256v1');
  if (process.env.CASSAFORTE_CHIAVE) { e.setPrivateKey(da64(process.env.CASSAFORTE_CHIAVE.trim())); return e; }
  if (!process.env.CASSAFORTE_SEME) return null;
  for (let i = 0; i < 9; i++) { try { e.setPrivateKey(Buffer.from(crypto.hkdfSync('sha256', process.env.CASSAFORTE_SEME, 'trading-hub', 'cassaforte/' + i, 32))); return e; } catch { /* fuori intervallo: si riprova */ } }
  return null;
}
const kek = (segreto, epk) => Buffer.from(crypto.hkdfSync('sha256', segreto, epk, 'trading-hub/privato', 32));
const chiudiGcm = (k, dati, aad) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv); c.setAAD(Buffer.from(aad)); return { iv: b64(iv), d: b64(Buffer.concat([c.update(dati), c.final(), c.getAuthTag()])) }; };
const apriGcm = (k, x, aad) => { const b = da64(x.d), c = crypto.createDecipheriv('aes-256-gcm', k, da64(x.iv)); c.setAAD(Buffer.from(aad)); c.setAuthTag(b.subarray(-16)); return Buffer.concat([c.update(b.subarray(0, -16)), c.final()]); };
const destinatari = () => JSON.parse(fs.readFileSync(CHIAVI, 'utf8')).chiavi;

function sigilla(nome, testo) {
  const ck = crypto.randomBytes(32), D = destinatari(); if (!D.length) throw new Error('Nessun destinatario in privato/chiavi.json');
  const buste = D.map(d => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const epk = e.getPublicKey(); return { id: d.id, epk: b64(epk), ...chiudiGcm(kek(e.computeSecret(da64(d.pub)), epk), ck, nome) }; });
  fs.writeFileSync(busta(nome), JSON.stringify({ v: 1, nome, buste, dati: chiudiGcm(ck, Buffer.from(testo), nome) }) + '\n');
}
function leggi(nome) {
  const e = mia(); if (!e) throw new Error('Manca la chiave: CASSAFORTE_CHIAVE o CASSAFORTE_SEME');
  const B = JSON.parse(fs.readFileSync(busta(nome), 'utf8')), io = b64(e.getPublicKey()), d = destinatari().find(x => x.pub === io), x = d && B.buste.find(y => y.id === d.id);
  if (!x) throw new Error('Questa chiave non è tra quelle autorizzate');
  return apriGcm(apriGcm(kek(e.computeSecret(da64(x.epk)), da64(x.epk)), x, nome), B.dati, nome).toString('utf8');
}

const [cmd, ...arg] = process.argv.slice(2), quali = arg.length ? arg.filter(x => NOMI.includes(x)) : NOMI;
if (cmd === 'apri') { for (const n of quali) fs.writeFileSync(chiaro(n), leggi(n)); console.log('Aperti: ' + quali.join(', ')); }
else if (cmd === 'chiudi') {
  for (const n of quali) {
    const o = JSON.parse(fs.readFileSync(chiaro(n), 'utf8'));
    if (n === 'portfolio') fs.writeFileSync(chiaro(n), JSON.stringify(cambiCarico(o, ROOT), null, 2) + '\n');
    const t = fs.readFileSync(chiaro(n), 'utf8');
    let uguale = false; try { uguale = leggi(n) === t; } catch { /* prima volta */ }
    if (!uguale) sigilla(n, t);
  }
  const P = JSON.parse(fs.existsSync(chiaro('portfolio')) ? fs.readFileSync(chiaro('portfolio'), 'utf8') : leggi('portfolio')), C = JSON.parse(fs.existsSync(chiaro('pac')) ? fs.readFileSync(chiaro('pac'), 'utf8') : leggi('pac'));
  pubblica(P, C, ROOT); console.log('Chiusi: ' + quali.join(', ') + '. Rigenerati portafoglio.json e piani.json');
} else if (cmd === 'risigilla') { for (const n of NOMI) sigilla(n, leggi(n)); console.log('Richiusi per: ' + destinatari().map(d => d.nome).join(', ')); }
else if (cmd === 'chiave') { const e = mia(); if (!e) throw new Error('Manca la chiave'); console.log(b64(e.getPublicKey())); }
else { console.log('Uso: apri | chiudi | risigilla | chiave'); process.exit(1); }
