import { chromium } from '@playwright/test';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('publish');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer((q, r) => { let p = path.join(root, decodeURI(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/') || (fs.existsSync(p) && fs.statSync(p).isDirectory())) p = path.join(p, 'index.html'); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(4100);
fs.mkdirSync('shots', { recursive: true });
const O = 'http://127.0.0.1:4100';
const b = await chromium.launch(); const info = {};
for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 900, height: 900 }], ['desktop', { width: 1440, height: 900 }]]) {
  for (const [lang, home, locale] of [['en', '/', 'en-US'], ['es', '/es/', 'es-MX']]) {
    const c = await b.newContext({ viewport, locale, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.request().url().includes('web3forms') ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }) : r.abort());
    const p = await c.newPage(); const photos = []; p.on('request', (q) => { if (/hernandez_images/.test(q.url())) photos.push(path.basename(q.url())); });
    await p.goto(O + '/card.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
    await p.screenshot({ path: `shots/${size}-${lang}-card-top.png` });
    await p.locator('.quick-actions').screenshot({ path: `shots/${size}-${lang}-card-actions.png` });
    for (const e of await p.locator('.project').all()) await e.scrollIntoViewIfNeeded();
    await p.waitForTimeout(600); await p.locator('.work-section').screenshot({ path: `shots/${size}-${lang}-card-work.png` });
    info[`${size}-${lang}-card`] = { lang: await p.locator('html').getAttribute('lang'), photos: [...photos], overflow: await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
    if (size === 'tablet') { await c.close(); continue; }
    await p.goto(O + home, { waitUntil: 'load' });
    await p.locator('#testimonials').scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    await p.locator('#testimonials').screenshot({ path: `shots/${size}-${lang}-reviews.png` });
    for (const [id, v] of [['contactName', 'Test'], ['contactPhone', '815-555-0100'], ['contactAddress', '123 Main St, DeKalb'], ['projectDetails', 'Test only.']]) await p.fill('#' + id, v);
    await p.selectOption('#bestTime', 'afternoon'); await p.selectOption('#contactService', 'lawn-care');
    await p.locator('#contactForm input[type=checkbox][required]').check();
    await p.locator('#formLoadedAt').evaluate((i) => { i.value = String(Date.now() - 60000); });
    await p.click('#contactForm button[type="submit"]'); await p.locator('#modalMessage').waitFor(); await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/${size}-${lang}-sent.png` });
    if (lang === 'es') { await p.goto(O + '/es/snow-removal/'); await p.locator('.faq-item summary').nth(1).click(); await p.locator('.local-answers').screenshot({ path: `shots/${size}-es-snow.png` }); }
    await p.goto(O + home); await p.locator('footer').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('footer').screenshot({ path: `shots/${size}-${lang}-footer.png` });
    await c.close();
  }
}
fs.writeFileSync('shots/info.json', JSON.stringify(info, null, 1)); await b.close(); process.exit(0);
