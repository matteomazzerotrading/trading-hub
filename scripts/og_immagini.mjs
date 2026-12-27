// og_immagini.mjs — fotografa le schede di anteprima (assets/og.js) e le salva in og/ come JPEG 1200×630.
// Uso: node scripts/og_immagini.mjs [oggi mm40 sito titoli]   (serve playwright con chromium; il sito è servito in locale)
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tipi = process.argv.slice(2).length ? process.argv.slice(2) : ['oggi', 'mm40', 'sito', 'titoli'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const porta = server.address().port;
fs.mkdirSync(path.join(ROOT, 'og'), { recursive: true });
const browser = await chromium.launch();
let errori = 0;
for (const t of tipi) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('mm_intro', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  try {
    await p.goto(`http://127.0.0.1:${porta}/#og-${t}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__ogPronto === true, null, { timeout: 60000 });
    await p.screenshot({ path: path.join(ROOT, 'og', `${t}.jpg`), type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    console.log(`og/${t}.jpg pronta`);
  } catch (e) { errori++; console.error(`og/${t}.jpg non riuscita: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
await browser.close(); server.close();
process.exit(errori === tipi.length ? 1 : 0);
