// node city.cjs clips/<file>.json <name> [preview]   the app as a city: every section is a district, the camera flies between them
// clip: takes {district: take}, play {district: start second}, keys [{t, at, x, y, w, tilt, roll}], words [{from, to, text, y}], secs, hue
//   x, y: the point of the phone screen to look at (0..1), w: how many phone widths fit across the frame
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const [, , file, name, preview] = process.argv, FPS = 30, END = 2.2;
const clip = JSON.parse(fs.readFileSync(file))[name]; if (!clip) throw new Error('no clip ' + name);
const BASE = { feed: 'feed', post: 'hello', arcade: 'arcade', rules: 'rules', map: 'map', news: 'news', profile: 'profile', values: 'values', events: 'events', stickers: 'stickers', language: 'language', mission: 'mission' };
const takes = { ...BASE, ...clip.takes }, dir = (d) => path.join(__dirname, 'out/takes', takes[d]);
const count = Object.fromEntries(Object.keys(takes).map((d) => [d, fs.readdirSync(dir(d)).length]));

async function setup({ clip, count, END }) {
  const face = new FontFace('Outfit', 'url(/asset/outfit.woff2)', { weight: '100 900' }); document.fonts.add(await face.load());
  const load = async (u) => createImageBitmap(await (await fetch(u)).blob());
  const W = 1080, H = 1920, make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const FLAG = ['#e5383b', '#f97a16', '#f7c325', '#22b455', '#3b82f6', '#7c3aed'], PH = 844 / 390;
  // District plan: columns 1.9 apart, rows 3.3 apart, every second column shifted down
  const PLAN = [['news', 'post', 'arcade', 'values'], ['profile', 'feed', 'rules', 'events'], ['stickers', 'map', 'language', 'mission']];
  const TITLE = { news: 'NEWS', post: 'YOUR POST', arcade: 'ARCADE', values: 'VALUES', profile: 'PROFILE', feed: 'FEED', rules: 'RULES', events: 'EVENTS', stickers: 'STICKERS', map: 'MAP', language: 'LANGUAGES', mission: 'MISSION' };
  const POS = {}; PLAN.forEach((r, j) => r.forEach((d, i) => { POS[d] = [(i - 1.5) * 1.9, (j - 1) * 3.35 + (i % 2 ? .55 : -.55)]; }));
  const C = make(W, H), g = C.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
  const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const P = g.createProgram();
  g.attachShader(P, sh(g.VERTEX_SHADER, `#version 300 es
in vec2 a; uniform mat4 M; uniform vec4 box; uniform float z; out vec2 uv; out vec2 p; out vec2 w;
void main(){ uv=a; p=(a-.5)*box.zw; w=box.xy+p; gl_Position=M*vec4(w.x,-w.y,z,1.); }`));
  g.attachShader(P, sh(g.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 uv; in vec2 p; in vec2 w; uniform vec4 box; uniform float r, soft, time; uniform int mode; uniform vec4 col; uniform sampler2D T; uniform vec3 F[6]; out vec4 o;
float rr(vec2 q, vec2 b, float r){ vec2 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void main(){
  if(mode==2){ // ground: the flag, dimmed, with streets of light
    float k=clamp((w.y+5.6)/11.2*6.,0.,5.999); float i=floor(k), f=fract(k); vec3 c=mix(F[int(i)],F[int(min(i+1.,5.))],smoothstep(.55,1.,f));
    vec2 q=abs(fract(w*1.0)-.5); float aa=fwidth(w.x)*1.2; float grid=smoothstep(.5-.012-aa,.5,max(q.x,q.y))*clamp(.05/aa,0.,1.)*.5;
    float pulse=.5+.5*sin(w.x*1.3-time*2.2+i*1.9); vec3 b=c*(.34+.10*pulse)+vec3(.05,.02,.10); b+=grid*c*.55;
    float d=length(w*vec2(1.,.8)); o=vec4(mix(b,vec3(.07,.035,.15),smoothstep(6.5,13.,d)),1.); return; }
  float d=rr(p,box.zw*.5-soft,r); float a=soft>0.?pow(1.-smoothstep(-soft,soft,d),1.5):1.-smoothstep(-fwidth(d),0.,d);
  vec4 c=mode==1?texture(T,uv):col; o=vec4(c.rgb,c.a*a*(mode==1?col.a:1.)); }`));
  g.linkProgram(P); g.useProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P));
  const U = (n) => g.getUniformLocation(P, n), u = Object.fromEntries(['M', 'box', 'z', 'r', 'soft', 'time', 'mode', 'col', 'T', 'F'].map((n) => [n, U(n)]));
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
  const A = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(A); g.vertexAttribPointer(A, 2, g.FLOAT, false, 0, 0);
  g.uniform3fv(u.F, FLAG.flatMap((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));
  g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA);
  const aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const tex = (img, old) => { const t = old || g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (aniso) g.texParameterf(g.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const S = {}; for (const d in POS) S[d] = { f: -1, t: null };
  const label = {}; for (const d in POS) { const c = make(1024, 192), x = c.getContext('2d'); x.font = '900 150px Outfit'; const k = Math.min(1, 980 / x.measureText(TITLE[d]).width); x.font = `900 ${150 * k}px Outfit`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(TITLE[d], 512, 104); label[d] = tex(c); }
  const icon = await load('/asset/icon.png');

  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return o; };
  const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); }, mix = (a, b, v) => a + (b - a) * v;
  const spot = (k) => { const [x, y] = POS[k.at] || [0, 0]; return { x: x + ((k.x ?? .5) - .5), y: y + ((k.y ?? .5) - .5) * PH, w: k.w, tilt: k.tilt || 0, roll: k.roll || 0 }; };
  function camera(t) {
    const K = clip.keys; let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++;
    const a = spot(K[i]), b = spot(K[i + 1]), v = smooth((t - K[i].t) / (K[i + 1].t - K[i].t)), far = Math.hypot(a.x - b.x, a.y - b.y);
    // Long hops rise in the middle, so the viewer sees the city between two districts
    const hop = Math.sin(Math.PI * v) * Math.min(1, far / 3.2) * (Math.max(a.w, b.w) < 3 ? 1 : 0);
    return { x: mix(a.x, b.x, v), y: mix(a.y, b.y, v), w: Math.exp(mix(Math.log(a.w), Math.log(b.w), v) + hop * .95), tilt: mix(a.tilt, b.tilt, v) + hop * 26, roll: mix(a.roll, b.roll, v) };
  }
  function matrix(c) {
    const f = 1 / Math.tan(.32), dist = c.w / 2 * f * (H / W), n = dist * .05, z = dist * 30, asp = W / H, q = c.tilt * Math.PI / 180, r = c.roll * Math.PI / 180;
    const pr = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]);
    const T = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), X = new Float32Array([1, 0, 0, 0, 0, Math.cos(q), -Math.sin(q), 0, 0, Math.sin(q), Math.cos(q), 0, 0, 0, 0, 1]), Z = new Float32Array([Math.cos(r), Math.sin(r), 0, 0, -Math.sin(r), Math.cos(r), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // dist is set by the width of the frame, so w phone widths fit across it
    return mul(pr, mul(T(0, 0, -c.w / 2 * f / asp), mul(X, mul(Z, T(-c.x, c.y, -.1)))));
  }
  const quad = (x, y, w, h, z, r, mode, col, soft = 0) => { g.uniform4f(u.box, x, y, w, h); g.uniform1f(u.z, z); g.uniform1f(u.r, r); g.uniform1f(u.soft, soft); g.uniform1i(u.mode, mode); g.uniform4f(u.col, ...col); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); };
  async function world(t) {
    await Promise.all(Object.keys(POS).map(async (d) => { const at = clip.play?.[d], f = at === undefined ? (clip.still?.[d] ?? 0) : Math.max(0, Math.min(count[d] - 1, Math.floor((t - at) * 30))); if (S[d].f !== f) { S[d].f = f; S[d].img = await load(`/take/${d}/${String(Math.min(f, count[d] - 1)).padStart(4, '0')}.jpg`); S[d].fresh = true; } }));
    for (const d in S) if (S[d].fresh) { S[d].t = tex(S[d].img, S[d].t); S[d].img.close(); S[d].fresh = false; }
    const c = camera(t); g.viewport(0, 0, W, H); g.clearColor(.07, .035, .15, 1); g.clear(g.COLOR_BUFFER_BIT); g.uniformMatrix4fv(u.M, false, matrix(c)); g.uniform1f(u.time, t);
    quad(0, 0, 60, 60, 0, 0, 2, [0, 0, 0, 1]);
    const order = Object.keys(POS).sort((a, b) => POS[a][1] - POS[b][1]);
    for (const d of order) { const [x, y] = POS[d]; quad(x + .04, y + .1, 1.6, PH + .6, .001, .3, 0, [0, 0, .03, .62], .24); g.bindTexture(g.TEXTURE_2D, label[d]); quad(x, y - PH / 2 - .24, 1.5, .281, .002, 0, 1, [1, 1, 1, .95]); }
    for (const d of order) { const [x, y] = POS[d];
      for (let i = 0; i <= 8; i++) quad(x, y, 1.09, PH + .09, .01 + i * .0105, .145, 0, i === 8 ? [.055, .04, .09, 1] : [.42 - i * .01, .40 - i * .01, .5 - i * .01, 1]);
      g.bindTexture(g.TEXTURE_2D, S[d].t); quad(x, y, 1, PH, .1, .105, 1, [1, 1, 1, 1]); }
  }
  const O = make(W, H), X = O.getContext('2d');
  const back = (v) => { v = clamp(v) - 1; return 1 + 2.4 * v * v * v + 1.4 * v * v; }, out = (v) => 1 - Math.pow(1 - clamp(v), 4);
  function words(m, t) {
    if (t < m.from || t > m.to) return; const lines = m.text.split('\n'), gone = out((m.to - t) / .18); let s = m.size || 92; X.font = `800 ${s}px Outfit`; const wide = Math.max(...lines.map((l) => X.measureText(l).width)); if (wide > 900) s *= 900 / wide; X.font = `800 ${s}px Outfit`;
    const h = s * 1.36; let y = m.y ?? 300; X.textAlign = 'center'; X.textBaseline = 'middle';
    lines.forEach((l, i) => { const p = back((t - m.from + (m.from ? 0 : .5) - i * .1) / .34) * gone; if (p > .02) { const w = X.measureText(l).width + s * .7; X.save(); X.translate(W / 2, y + i * (h + 8)); X.scale(p, p); X.fillStyle = m.light ? '#fff' : '#160a30'; X.beginPath(); X.roundRect(-w / 2, -h / 2, w, h, h * .3); X.fill(); X.fillStyle = m.light ? '#160a30' : '#fff'; X.fillText(l, 0, s * .04); X.restore(); } });
  }
  function end(t) {
    X.fillStyle = `rgba(16,7,36,${.74 * out(t / .5)})`; X.fillRect(0, 0, W, H); const p = back(t / .5), z = 330 * p; X.save(); X.beginPath(); X.roundRect(W / 2 - z / 2, 740 - z / 2, z, z, z * .23); X.clip(); X.drawImage(icon, W / 2 - z / 2, 740 - z / 2, z, z); X.restore();
    X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#fff'; const q = out((t - .15) / .45); X.globalAlpha = q; X.font = '800 116px Outfit'; X.fillText('PRIDE', W / 2, 1020 + (1 - q) * 60); X.fillText('Social Network', W / 2, 1146 + (1 - q) * 60); X.globalAlpha = out((t - .5) / .4); X.font = '500 52px Outfit'; X.fillText('Free on Google Play and the web', W / 2, 1286); X.globalAlpha = 1;
  }
  window.frame = async (t) => { await world(t); X.globalAlpha = 1; X.drawImage(C, 0, 0); for (const m of clip.words) words(m, t); if (t > clip.secs) end(t - clip.secs); return O.toDataURL('image/jpeg', .93); };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
  await p.route('http://reel.localhost/**', (r) => { const u = decodeURIComponent(new URL(r.request().url()).pathname).split('/').slice(1); if (!u[0]) return r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }); r.fulfill({ path: u[0] === 'asset' ? path.join(__dirname, 'assets', u[1]) : path.join(dir(u[1]), u[2]) }); });
  await p.goto('http://reel.localhost/'); await p.evaluate(setup, { clip, count, END });
  const N = Math.round((clip.secs + END) * FPS), shot = async (f) => Buffer.from((await p.evaluate((t) => frame(t), f / FPS)).slice(23), 'base64');
  if (preview) { const n = 14; for (let i = 0; i < n; i++) { const f = Math.round(i * (N - 1) / (n - 1)); fs.writeFileSync(`out/${name}-00-${String(f).padStart(4, '0')}.jpg`, await shot(f)); } await b.close(); return; }
  const out = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '22', '-preset', 'fast', '-g', '60', `out/${name}.raw.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < N; f++) if (!out.stdin.write(await shot(f))) await new Promise((r) => out.stdin.once('drain', r));
  out.stdin.end(); process.exitCode = (await new Promise((r) => out.on('close', r))) ? 1 : 0; console.log(name, 'done', N / FPS + ' s'); await b.close();
})();
