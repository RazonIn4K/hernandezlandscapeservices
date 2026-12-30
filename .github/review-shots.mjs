import { chromium } from '@playwright/test';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
let root = path.resolve('publish');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer((q, r) => { let p = path.join(root, decodeURI(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/') || (fs.existsSync(p) && fs.statSync(p).isDirectory())) p = path.join(p, 'index.html'); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(p).pipe(r); }).listen(4100);
fs.mkdirSync('shots', { recursive: true });
const O = 'http://127.0.0.1:4100'; const b = await chromium.launch(); const info = {};
const offline = (c) => c.route((u) => u.hostname !== '127.0.0.1', (r) => r.request().url().includes('web3forms') ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }) : r.abort());
const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
for (const [size, viewport] of [['narrow', { width: 320, height: 640 }], ['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  for (const [lang, home, locale] of [['en', '/', 'en-US'], ['es', '/es/', 'es-MX']]) {
    const c = await b.newContext({ viewport, locale, serviceWorkers: 'block', reducedMotion: 'reduce' }); await offline(c); const p = await c.newPage(); const k = `${size}-${lang}`; info[k] = {};
    await p.goto(O + home, { waitUntil: 'load' }); await p.waitForTimeout(500); await p.screenshot({ path: `shots/${k}-hero.png` });
    for (const [n, s] of [['services', '#services'], ['reviews', '#testimonials']]) { await p.locator(s).scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.locator(s).screenshot({ path: `shots/${k}-${n}.png` }); }
    info[k].home = await over(p);
    for (const [id, v] of [['contactName', 'Test'], ['contactPhone', '815-555-0100'], ['contactAddress', '123 Main St, DeKalb'], ['projectDetails', 'Test only.']]) await p.fill('#' + id, v);
    await p.selectOption('#contactService', 'lawn-care'); await p.locator('#contactForm input[type=checkbox][required]').check();
    await p.locator('#contactForm').screenshot({ path: `shots/${k}-form.png` });
    await p.locator('#formLoadedAt').evaluate((i) => { i.value = String(Date.now() - 60000); });
    await p.click('#contactForm button[type="submit"]'); await p.locator('#modalMessage').waitFor(); await p.waitForTimeout(300); await p.screenshot({ path: `shots/${k}-sent.png` });
    await p.goto(O + (lang === 'es' ? '/es/gallery/' : '/gallery/'), { waitUntil: 'load' }); await p.locator('.photo-grid').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: `shots/${k}-gallery.png` }); info[k].gallery = await over(p);
    await p.goto(O + (lang === 'es' ? '/es/tree-removal/' : '/tree-removal/'), { waitUntil: 'load' }); await p.waitForTimeout(300); await p.screenshot({ path: `shots/${k}-tree.png` }); info[k].tree = await over(p);
    await p.goto(O + '/card.html', { waitUntil: 'load' }); await p.locator('.review-quote').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('.review-quote').screenshot({ path: `shots/${k}-card-review.png` }); info[k].card = await over(p);
    await c.close();
  }
}
// A returning visitor: visit the live version with its service worker, then swap in this release.
const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage();
root = path.resolve('../live'); await p.goto(O + '/', { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(2500); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1000);
const css = () => p.evaluate(async () => { const l = document.querySelector('link[href*="site.css"]').href; const t = await (await fetch(l)).text(); return { url: l.split('/').pop(), hasOldRule: t.includes('testimonial-source-link{letter-spacing'), controlled: !!navigator.serviceWorker.controller, caches: await caches.keys() }; });
info.returningBefore = await css(); root = path.resolve('publish'); await p.goto(O + '/', { waitUntil: 'load' }); info.returningFirstVisit = await css(); await p.waitForTimeout(3000); await p.goto(O + '/es/', { waitUntil: 'load' }); info.returningNextVisit = await css();
fs.writeFileSync('shots/info.json', JSON.stringify(info, null, 1)); console.log(JSON.stringify(info)); await b.close(); process.exit(0);
