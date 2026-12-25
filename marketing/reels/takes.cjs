// node takes.cjs [name...]   films short live takes of the app into out/takes/<name>/0000.jpg (30 fps, 1170x2532)
// Needs the site running: npx vite --port 5199 --host 127.0.0.1
const { open, chromium } = require('./app.cjs');
const fs = require('fs'), path = require('path');
const FPS = 30, ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

// Each take: url, secs, optional prep(page) and step(page, seconds, frame) that runs before every frame
const scroll = (from, a, to, b) => (p, t) => p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), from + (to - from) * ease((t - a) / (b - a)));
const at = (list) => { let i = 0; return async (p, t, f) => { while (i < list.length && t >= list[i][0]) await list[i++][1](p, t, f); }; };
const tap = (find) => async (p) => {
  const el = find(p), b = await el.boundingBox(); if (!b) throw new Error('nothing to tap');
  await p.evaluate(([x, y]) => { const d = document.createElement('div'); d.className = 'reel-tap'; d.style.cssText = `position:fixed;left:${x - 26}px;top:${y - 26}px;width:52px;height:52px;border-radius:50%;background:rgba(124,58,237,.35);border:2px solid rgba(255,255,255,.9);z-index:99999;pointer-events:none`; d.dataset.left = 9; document.body.append(d); }, [b.x + b.width / 2, b.y + b.height / 2]);
  await el.click({ timeout: 4000, force: true });
};
const write = (text, sticker, tab, from = .3) => {
  let n = 0; const typed = from + text.length * .055;
  const rest = at([[typed + .15, tap((p) => p.locator('button[title="Add sticker"]').first())], ...(tab ? [[typed + .5, tap((p) => p.getByRole('tab', { name: tab }))]] : []), [typed + .9, tap((p) => p.getByRole('button', { name: sticker, exact: true }).first())],
    [typed + 1.3, (p) => p.keyboard.press('Escape')], [typed + 1.6, tap((p) => p.getByRole('button', { name: 'Post', exact: true }))]]);
  return { url: '/dashboard', secs: typed + 3.6, prep: (p) => p.locator('textarea').first().focus(), step: async (p, t, f) => {
    const want = Math.min(text.length, Math.floor((t - from) / .055)); while (n < want) await p.keyboard.type(text[n++]); await rest(p, t, f); } };
};
const TAKES = {
  feed: { url: '/dashboard', secs: 5, prep: async () => {}, step: (() => { const s = scroll(0, 1.6, 760, 4.8), a = at([[.8, tap((p) => p.locator('button:has(svg.lucide-heart)').first())]]); return async (p, t, f) => { await a(p, t, f); await s(p, t); }; })() },
  hello: write('Hello from the smallest town you have never heard of', '👋', 'Mood'),
  sunlight: write('Today I am sunlight', '💛'),
  dance: write('Anything from the 90s. I will be on the table.', '🕺', 'Mood'),
  small: write('Small town. Everyone knows my dog, and now my girlfriend too.', '💜'),
  proud: write('I said it out loud this year.', '✨'),
  year: write('In 2027 I want more dancing.', '💃', 'Mood'),
  stickers: { url: '/dashboard', secs: 4, step: at([[.2, tap((p) => p.locator('button[title="Add sticker"]').first())], [1.2, tap((p) => p.getByRole('tab', { name: 'Love' }))], [2, tap((p) => p.getByRole('tab', { name: 'Mood' }))], [2.8, tap((p) => p.getByRole('tab', { name: 'Nature' }))]]) },
  arcade: { url: '/arcade', secs: 9, prep: async (p) => {
    // The paddle follows the lowest thing worth catching; the draw calls tell where things are
    await p.evaluate(() => { let s = 11; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.seen = []; const f = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (c, x, y) { window.seen.push([c, x, y]); return f.call(this, c, x, y); };
      const c = document.querySelector('canvas'); window.scrollTo({ top: c.getBoundingClientRect().top + scrollY - 150, behavior: 'instant' }); });
    await p.getByRole('button', { name: /^Play/ }).click(); await p.waitForTimeout(400); await p.clock.runFor(1600); },
    step: (() => { let x = 180; return async (p) => { const s = await p.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(), s = window.seen; window.seen = []; return { s, l: c.left, t: c.top, k: c.width / 360 }; });
      const good = s.s.filter((i) => i[0] !== '💣' && i[2] < 500).sort((a, b) => b[2] - a[2])[0], bomb = s.s.find((i) => i[0] === '💣' && i[2] > 380 && i[2] < 520); let goal = good ? good[1] + 14 : x;
      if (bomb && Math.abs(bomb[1] + 12 - goal) < 62) goal = bomb[1] + 12 + (goal < bomb[1] + 12 ? -64 : 64); x += Math.max(-13, Math.min(13, goal - x)); await p.mouse.move(s.l + x * s.k, s.t + 400 * s.k); }; })() },
  rules: { url: '/guidelines', secs: 6.5, step: scroll(0, .5, 1500, 6.2) },
  news: { url: '/news', secs: 4, step: scroll(150, .3, 760, 3.8) },
  profile: { url: '/users/%40you', secs: .1 },
  values: { url: '/values', secs: 5, step: scroll(330, .3, 860, 4.8) },
  events: { url: '/events', secs: .1 },
  mission: { url: '/mission', secs: .1 },
  map: { url: '/community-map', secs: 5.5, step: (() => { let n = 0; const s = scroll(0, .2, 330, 1.2), T = 'Rainbow Cafe', a = at([[1.5, tap((p) => p.getByRole('button', { name: /Add your business/ }))], [2.2, (p) => p.locator('#name').focus()]]);
    return async (p, t, f) => { if (t < 1.4) await s(p, t); await a(p, t, f); const w = Math.min(T.length, Math.floor((t - 2.4) / .07)); while (n < w) await p.keyboard.type(T[n++]); }; })() },
  language: { url: '/guidelines', secs: 6, step: at([[.3, tap((p) => p.getByRole('button', { name: /^Language/ }))], [1.2, tap((p) => p.getByRole('menuitem').filter({ hasText: /Espa/ }))], [2.4, tap((p) => p.locator('header button').filter({ has: p.locator('svg.lucide-globe') }).first())], [3.3, tap((p) => p.getByRole('menuitem').filter({ hasText: /Fran/ }))]]) },
};

async function film(browser, name) {
  const k = TAKES[name], dir = path.join(__dirname, 'out/takes', name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const p = await open(browser, k.url); await p.clock.pauseAt(await p.evaluate(() => Date.now()) + 1000); if (k.prep) await k.prep(p); const N = Math.max(1, Math.round(k.secs * FPS));
  for (let f = 0; f < N; f++) {
    if (k.step) await k.step(p, f / FPS, f);
    if (f) await p.clock.runFor(33);
    await p.evaluate(() => document.querySelectorAll('.reel-tap').forEach((d) => { const n = --d.dataset.left; if (n < 0) return d.remove(); d.style.opacity = Math.min(1, n / 5); d.style.transform = `scale(${1.5 - n * .07})`; }));
    await p.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 });
  }
  await p.context().close(); console.log(name, N);
}
(async () => {
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TAKES), b = await chromium.launch();
  await Promise.all([0, 1, 2].map(async () => { while (want.length) { const n = want.shift(); try { await film(b, n); } catch (e) { console.log(n, 'FAILED', e.message.slice(0, 400)); process.exitCode = 1; } } }));
  await b.close();
})();
