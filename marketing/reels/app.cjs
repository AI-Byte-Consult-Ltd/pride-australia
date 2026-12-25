// Opens the PRIDE app from a local copy of the site as a phone, signed in, with demo answers instead of the real server.
// No real member or real number is ever on screen: the feed holds only the account's own public questions.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.APP || 'http://127.0.0.1:5199';
const ME = '00000000-0000-4000-8000-000000000001', PRIDE = '00000000-0000-4000-8000-000000000002';
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'assets/icon.png')).toString('base64');
const POSTS = [
  ['Where are you watching from?\n\nDrop your city or town. Bonus points if nobody here has heard of it.', '🌍'],
  ['Every colour on the flag means something. Which one are you today?', '🏳️‍🌈'],
  ['One song. The whole dance floor runs to it.\n\nWhich one is it?', '🪩'],
  ['Big city or small town: where is it easier to be yourself?', null],
  ['What are you proud of this year?\n\nBig things count. Getting through it counts too.', '✨'],
  ['You deserve to feel safe online. Not as a bonus. As a starting point.', '💜'],
];
const row = ([content, sticker], i) => ({ post_id: `00000000-0000-4000-9000-00000000000${i}`, item_type: 'post', content, sticker, image_url: null,
  created_at: new Date(Date.now() - (i * 47 + 6) * 6e4).toISOString(), item_time: new Date(Date.now() - (i * 47 + 6) * 6e4).toISOString(),
  author_id: PRIDE, author_name: 'PRIDE Social Network', author_username: '@pride', author_avatar: icon, like_count: 0, reply_count: 0, echo_count: 0,
  liked_by_me: false, echoed_by_me: false, echoer_id: null, echoer_name: null, echoer_username: null, echo_message: null });

async function open(browser, url, { native = true, scale = 3 } = {}) {
  const env = fs.readFileSync(path.join(__dirname, '../../.env'), 'utf8'), ref = env.match(/VITE_SUPABASE_URL="?https:\/\/([a-z0-9]+)/)[1];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'en-US' });
  const p = await ctx.newPage(), mine = []; await p.clock.install(); await p.routeWebSocket(/supabase/, () => {});
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 86400;
  const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'you@example.com', user_metadata: { display_name: 'You' }, app_metadata: {}, created_at: new Date().toISOString() };
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, exp, role: 'authenticated' })}.x`, refresh_token: 'demo', token_type: 'bearer', expires_in: 86400, expires_at: exp, user };
  await p.addInitScript(([k, v, native]) => { localStorage.setItem(k, v); for (const c of ['cookie-consent', 'cookieConsent', 'pride-cookie-consent']) localStorage.setItem(c, 'accepted'); if (native) window.androidBridge = { postMessage() {} }; }, [`sb-${ref}-auth-token`, JSON.stringify(session), native]);
  // Everything that is not the local site stays inside this machine
  await p.route((u) => !u.href.startsWith(BASE), async (r) => {
    const u = r.request().url(), one = (r.request().headers().accept || '').includes('vnd.pgrst.object');
    if (!u.includes('supabase')) return r.abort();
    const json = (o) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (u.includes('/auth/v1/user')) return json(user);
    if (u.includes('/rpc/get_feed')) return json([...mine, ...POSTS.map(row)]);
    if (u.includes('/rest/v1/posts') && r.request().method() === 'POST') {
      const d = r.request().postDataJSON(); mine.unshift({ ...row([d.content, d.sticker], 0), post_id: '00000000-0000-4000-9000-0000000000ff', author_id: ME, author_name: 'You', author_username: '@you', author_avatar: null, created_at: new Date().toISOString(), item_time: new Date().toISOString() });
      return json([]);
    }
    if (u.includes('/rpc/arcade_start')) return json('00000000-0000-4000-a000-000000000001');
    if (u.includes('/profiles')) { const me = { user_id: ME, display_name: 'You', username: '@you', pride_coins: 100 }; return json(one ? me : [me]); }
    return json(one ? null : []);
  });
  await p.goto(BASE + url); await p.clock.runFor(1500); await p.waitForTimeout(700); await p.clock.runFor(1500);
  await p.addStyleTag({ content: '::-webkit-scrollbar{display:none}' });
  return p;
}
module.exports = { open, chromium };
