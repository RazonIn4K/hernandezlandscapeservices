import { chromium } from '@playwright/test';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('publish');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer((q, r) => { let p = path.join(root, decodeURI(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/') || (fs.existsSync(p) && fs.statSync(p).isDirectory())) p = path.join(p, 'index.html'); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(4100);
fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch();
for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const c = await b.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
  const p = await c.newPage();
  for (const [lang, home] of [['en', '/'], ['es', '/es/']]) {
    await p.goto('http://127.0.0.1:4100' + home, { waitUntil: 'load' });
    await p.evaluate(() => { const d = document.querySelector('#instant-quote details'); if (d) d.open = true; document.querySelectorAll('#quoteForm details').forEach((e) => { e.open = true; }); });
    await p.locator('#instant-quote').scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    await p.fill('#instantName', 'Test'); await p.fill('#instantPhone', '815-555-0100'); await p.fill('#propertyAddress', '123 Main St'); await p.fill('#zipCode', '60115');
    await p.selectOption('#serviceType', 'leaf-removal'); await p.selectOption('#propertySize', 'medium');
    await p.click('#sendInstantRequestBtn'); await p.waitForTimeout(300);
    await p.locator('#instant-quote').screenshot({ path: `shots/${size}-${lang}-price.png` });
    await p.locator('.field-map-card').scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    await p.locator('#service-area').screenshot({ path: `shots/${size}-${lang}-map.png` });
    await p.locator('#testimonials').scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    await p.locator('#testimonials').screenshot({ path: `shots/${size}-${lang}-reviews.png` });
    for (const doc of ['privacy', 'terms']) { await p.goto(`http://127.0.0.1:4100${lang === 'es' ? '/es' : ''}/${doc}.html`); await p.waitForTimeout(300); await p.screenshot({ path: `shots/${size}-${lang}-${doc}.png`, fullPage: true }); }
  }
  await p.goto('http://127.0.0.1:4100/es/lawn-care/'); await p.waitForTimeout(400); await p.screenshot({ path: `shots/${size}-es-lawn.png` });
  await c.close();
}
await b.close(); process.exit(0);
