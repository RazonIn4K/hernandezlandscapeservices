import { chromium, webkit } from '@playwright/test';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const serve = (dir, port) => http.createServer((q, r) => { let p = path.join(path.resolve(dir), decodeURI(new URL(q.url, 'http://x').pathname)); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(port);
serve('../live', 4101); serve('publish', 4102); fs.mkdirSync('shots', { recursive: true }); const info = {};
for (const [name, engine] of [['chrome', chromium], ['safari', webkit]]) {
  const b = await engine.launch();
  for (const [when, port] of [['before', 4101], ['after', 4102]]) for (const [lang, page] of [['en', '/emergency-tree-removal/'], ['es', '/es/emergency-tree-removal/']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.request().url().includes('web3forms') ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }) : r.abort());
    const p = await c.newPage(); await p.goto(`http://127.0.0.1:${port}${page}`, { waitUntil: 'load' });
    const k = `${name}-${when}-${lang}`;
    await p.fill('#emergencyName', 'Test'); await p.fill('#emergencyPhone', '815 555 0100'); await p.fill('#emergencyLocation', '60115'); await p.selectOption('#emergencyType', 'storm-damage');
    const btn = p.locator('#emergencyDispatchForm button[type="submit"]'); await btn.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `shots/${k}-1.png` });
    await btn.tap(); await p.locator('#emergencyDispatchForm').waitFor({ state: 'detached' }); await p.waitForTimeout(600); await p.screenshot({ path: `shots/${k}-2.png` });
    info[k] = await p.evaluate(() => { const r = [...document.querySelectorAll('[role=status]')].find((e) => /submitted|enviada/.test(e.textContent)).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), screen: innerHeight, focus: document.activeElement.tagName }; });
    info[k].smallFields = await p.evaluate(() => 0);
    await c.close();
  }
  const c = await b.newContext({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block' }); const p = await c.newPage(); info[`${name}-zoom`] = {};
  for (const u of ['/', '/es/', '/tree-removal/', '/emergency-tree-removal/']) { await p.goto('http://127.0.0.1:4102' + u, { waitUntil: 'load' }); info[`${name}-zoom`][u] = await p.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not(.hidden),select,textarea')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `${e.id || e.name} ${getComputedStyle(e).fontSize}`)); }
  await b.close();
}
fs.writeFileSync('shots/info.json', JSON.stringify(info, null, 1)); console.log(JSON.stringify(info)); process.exit(0);
