/**
 * KnoxiaOS smoke test (polish round 1, audit item C4).
 * Catches the kind of mistake that let an emptied Minesweeper file ship.
 *
 *   cd tools && npm install && npx playwright install chromium && npm test
 *
 * 1. Every .js / .css file in the site is non-empty and every script parses.
 * 2. The site loads, the intro hands over to the desktop, and every app in
 *    APP_META opens without throwing.
 * 3. Shut down goes back to the monitor.
 * Any page error fails the run. Exit code 0 = all good.
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const problems = [];

// 1. static checks
function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        if (['node_modules', '.git', 'tools'].includes(e.name)) return [];
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : [p];
    });
}
for (const file of walk(ROOT).filter(f => /\.(js|css)$/.test(f))) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    if (!src.trim()) { problems.push(`EMPTY FILE: ${rel}`); continue; }
    if (file.endsWith('.js') && rel !== 'main.js' && rel !== 'landing-room.js') {   // both are ES modules
        try { new vm.Script(src, { filename: rel }); } catch (e) { problems.push(`SYNTAX: ${rel}: ${e.message}`); }
    }
}

// 2 + 3. in the browser
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
}).listen(0);
const url = `http://localhost:${server.address().port}/index.html?transition=post`;

// Optional for offline machines: KNOXIA_CHROME = path to a Chrome binary,
// KNOXIA_CDN_DIR = a node_modules folder with three, gsap and @supabase/supabase-js.
const browser = await chromium.launch(process.env.KNOXIA_CHROME ? { executablePath: process.env.KNOXIA_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
if (process.env.KNOXIA_CDN_DIR) {
    const nm = process.env.KNOXIA_CDN_DIR;
    const local = u => u.includes('three@0.160.0/') ? path.join(nm, 'three', u.split('three@0.160.0/')[1].split('?')[0])
        : u.includes('gsap.min.js') ? path.join(nm, 'gsap/dist/gsap.min.js')
        : u.includes('supabase-js') ? path.join(nm, '@supabase/supabase-js/dist/umd/supabase.js') : null;
    await page.route('**/*', r => {
        const u = r.request().url(), f = local(u);
        if (f && fs.existsSync(f)) return r.fulfill({ path: f, contentType: 'application/javascript' });
        return u.startsWith('http://localhost') ? r.continue() : r.abort();
    });
}
page.on('pageerror', e => problems.push(`PAGE ERROR: ${e.message}`));
try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(6000);
    // the landing is a 3D room now (no visible button): Enter powers on, same as the tower's power button
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('taskbar')?.children.length > 0, null, { timeout: 60000 });
    await page.evaluate(() => document.querySelector('.kfr-skip')?.click());
    await page.waitForTimeout(1500);
    const apps = await page.evaluate(() => Object.keys(APP_META));
    for (const id of apps) {
        const result = await page.evaluate(app => {
            try { windows.slice().forEach(w => closeWindow(w.id)); launchApp(app); return 'ok'; }
            catch (e) { return e.message; }
        }, id);
        if (result !== 'ok') problems.push(`APP ${id}: ${result}`);
        await page.waitForTimeout(400);
    }
    await page.evaluate(() => { windows.slice().forEach(w => closeWindow(w.id)); triggerShutdown(); });
    await page.waitForFunction(() => document.getElementById('os-layer')?.style.display === 'none', null, { timeout: 30000 })
        .catch(() => problems.push('SHUTDOWN: never returned to the monitor'));
} catch (e) {
    problems.push(`FLOW: ${e.message}`);
}
await browser.close(); server.close();

if (problems.length) { console.error('SMOKE TEST FAILED\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('Smoke test passed: files ok, every app opens, shutdown works.');
