// node reel.cjs clips/<file>.json <name> [preview]   preview: a few stills per scene instead of the film
// Scene kinds: text, options, stripes, phone. Every clip ends with the PRIDE card (last 2.4 s).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const [, , file, name, preview] = process.argv;
const clip = JSON.parse(fs.readFileSync(file))[name];
if (!clip) throw new Error('no clip ' + name);
const asset = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(__dirname, 'assets', f)).toString('base64');
const FPS = 30, scenes = [...clip.scenes, { kind: 'end', secs: 2.4 }];
const images = { icon: asset('icon.png', 'image/png') };
for (const s of scenes) if (s.kind === 'phone') images[s.screen] = asset(`screen-${s.screen}.jpg`, 'image/jpeg');

async function setup({ font, images }) {
  const face = new FontFace('Outfit', `url(${font})`, { weight: '100 900' });
  document.fonts.add(await face.load());
  const I = {};
  for (const k in images) { I[k] = new Image(); I[k].src = images[k]; await I[k].decode(); }
  const W = 1080, H = 1920, make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const C = make(W, H), X = C.getContext('2d'), B = make(270, 480), Y = B.getContext('2d');
  const FLAG = ['#e5383b', '#f97a16', '#f7c325', '#22b455', '#3b82f6', '#7c3aed'];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const out = (v) => 1 - Math.pow(1 - clamp(v), 4);
  const back = (v) => { v = clamp(v) - 1; return 1 + 2.4 * v * v * v + 1.4 * v * v; };
  const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))},${a})`;
  const setFont = (size, weight = 800) => { X.font = `${weight} ${size}px Outfit, Inter, sans-serif`; };

  function backdrop(t, hue) {
    Y.globalCompositeOperation = 'source-over'; Y.fillStyle = '#150b2b'; Y.fillRect(0, 0, 270, 480);
    Y.globalCompositeOperation = 'screen';
    const spots = [[60, 90, 230, 0, .85], [230, 250, 210, 1, .6], [70, 430, 240, 5, .7]];
    spots.forEach(([x, y, r, k, a], i) => {
      const px = x + 34 * Math.sin(t * .55 + i * 2.1), py = y + 40 * Math.cos(t * .42 + i * 1.7);
      const g = Y.createRadialGradient(px, py, 0, px, py, r), c = FLAG[(hue + k) % 6];
      g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); Y.fillStyle = g; Y.fillRect(0, 0, 270, 480);
    });
    X.imageSmoothingQuality = 'high'; X.drawImage(B, 0, 0, W, H);
    X.fillStyle = 'rgba(16,8,34,.10)'; X.fillRect(0, 0, W, H);
  }
  function fit(lines, max, width) { let s = max; for (;;) { setFont(s); if (s < 50 || Math.max(...lines.map((l) => X.measureText(l).width)) <= width) return s; s -= 4; } }
  // Words rise in one after another; returns the bottom of the block
  function words(text, cy, max, t, color = '#fff') {
    const lines = text.split('\n'), size = fit(lines, max, 900), lh = size * 1.1, top = cy - (lines.length * lh) / 2; let k = 0;
    X.textBaseline = 'middle'; X.textAlign = 'left'; X.fillStyle = color;
    lines.forEach((l, i) => {
      setFont(size); let x = (W - X.measureText(l).width) / 2;
      for (const w of l.split(' ')) {
        const p = out((t - k++ * .07) / .45); X.globalAlpha = p;
        X.fillText(w, x, top + (i + .5) * lh + (1 - p) * 70); x += X.measureText(w + ' ').width;
      }
    });
    X.globalAlpha = 1; return top + lines.length * lh;
  }
  function stripes(s, t) {
    const h = H / 6;
    s.items.forEach((w, i) => {
      const p = out((t - i * s.step) / .5); if (t < i * s.step) return;
      X.fillStyle = FLAG[i]; X.fillRect(i % 2 ? W * (1 - p) : 0, i * h, W * p + 1, h + 1);
      const q = out((t - i * s.step - .16) / .4); X.globalAlpha = q; setFont(150); X.textBaseline = 'middle'; X.textAlign = 'center';
      X.fillStyle = i === 2 ? '#1b1033' : '#fff'; X.fillText(w, W / 2 + (1 - q) * (i % 2 ? 90 : -90), (i + .5) * h + 6); X.globalAlpha = 1;
    });
  }
  function options(s, t, hue) {
    const bottom = words(s.text, 560, 132, t), n = s.items.length, h = 138, gap = 30, y0 = Math.max(880, bottom + 90);
    s.items.forEach((w, i) => {
      const at = .55 + i * .38; if (t < at) return; const p = back((t - at) / .4), y = y0 + i * (h + gap), c = (hue + i) % 6;
      X.save(); X.translate(W / 2, y + h / 2); X.scale(.7 + .3 * p, .7 + .3 * p); X.globalAlpha = clamp((t - at) / .15);
      X.fillStyle = FLAG[c]; X.beginPath(); X.roundRect(-400, -h / 2, 800, h, h / 2); X.fill();
      X.fillStyle = c === 2 ? '#1b1033' : '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle';
      let z = 64; do { setFont(z, 700); z -= 3; } while (X.measureText(w).width > 700); X.fillText(w, 0, 4); X.restore();
    });
  }
  function phone(s, t) {
    words(s.text, 350, 112, t);
    const p = out((t - .1) / .7), w = 700, h = 1330, x = (W - w) / 2, y = 600 + (1 - p) * 700, im = I[s.screen];
    X.save(); X.shadowColor = 'rgba(0,0,0,.45)'; X.shadowBlur = 60; X.shadowOffsetY = 24; X.fillStyle = '#0d0818';
    X.beginPath(); X.roundRect(x - 18, y - 18, w + 36, h + 80, 92); X.fill(); X.restore();
    X.save(); X.beginPath(); X.roundRect(x, y, w, h + 60, 74); X.clip(); X.fillStyle = '#fcfcfc'; X.fillRect(x, y, w, h + 60);
    const k = w / im.width, u = clamp((t - .9) / (s.secs - 1.2)), e = u * u * (3 - 2 * u), from = (s.from || 0) * im.height, to = (s.to || 0) * im.height;
    X.imageSmoothingQuality = 'high'; X.drawImage(im, x, y - (from + (to - from) * e) * k, w, im.height * k); X.restore();
  }
  function end(t) {
    const p = back(t / .5), z = 330 * p; X.save(); X.beginPath(); X.roundRect(W / 2 - z / 2, 760 - z / 2, z, z, z * .23); X.clip(); X.drawImage(I.icon, W / 2 - z / 2, 760 - z / 2, z, z); X.restore();
    words('PRIDE\nSocial Network', 1090, 116, t - .15);
    X.globalAlpha = out((t - .6) / .4); setFont(52, 500); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillText('Free on Google Play and the web', W / 2, 1290); X.globalAlpha = 1;
  }
  const draw = { text: (s, t) => words(s.text, 900, s.size || 168, t), options, stripes, phone, end: (s, t) => end(t) };
  window.frame = (s, i, t, T, hue) => { backdrop(T, hue); draw[s.kind](s, t, hue); return C.toDataURL('image/jpeg', .93); };
}

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.evaluate(setup, { font: asset('outfit.woff2', 'font/woff2'), images });
  const out = preview ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '22', '-preset', 'fast', '-g', '60', `out/${name}.raw.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i], N = Math.round(s.secs * FPS), hue = ((clip.hue || 0) + i * 2) % 6;
    const want = preview ? [6, Math.round(N * .45), N - 1] : [...Array(N).keys()];
    for (const f of want) {
      const d = await p.evaluate(([s, i, t, T, hue]) => frame(s, i, t, T, hue), [s, i, f / FPS + (i ? 0 : 0.55), // the first frame is the cover, so its text is already there
        (n + f) / FPS, hue]);
      const buf = Buffer.from(d.slice(23), 'base64');
      if (preview) fs.writeFileSync(`out/${name}-${String(i).padStart(2, '0')}-${String(f).padStart(4, '0')}.jpg`, buf);
      else if (!out.stdin.write(buf)) await new Promise((r) => out.stdin.once('drain', r));
    }
    n += N;
  }
  if (out) { out.stdin.end(); const code = await new Promise((r) => out.on('close', r)); if (code) process.exitCode = 1; }
  console.log(name, 'done', n / FPS + ' s'); await b.close();
})();
