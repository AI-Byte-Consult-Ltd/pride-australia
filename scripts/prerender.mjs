// Build-time prerender of the public pages (dist/index.html and dist/<route>.html
// written by spa-routes.mjs).
//
// Why: GitHub Pages serves those files as is, and in them #root is empty (13
// words of HTML). Search engines that do not run JavaScript, ChatGPT and other
// AI browsers saw an empty site. This script opens every public page in a
// headless browser, lets React render it, and writes the rendered #root plus
// the page's own <head> tags from react-helmet-async (title, description,
// canonical, Open Graph) into the file. React still renders the page on load
// (createRoot replaces #root, Helmet replaces its tags), so visitors see the
// same live site.
//
// Only the local build is reachable while rendering: live data (Supabase,
// news, accounts) is never frozen into HTML; those blocks load in the browser
// as before. Account pages (login, dashboard, admin...) are left as they are.
//
// Same approach as scripts/prerender.mjs on aibyteconsult.com. If Playwright or
// a browser is missing it prints a warning and leaves the files untouched, so a
// build never fails on it. Set PRERENDER=0 to skip.
import { createServer } from "node:http";
import { readFile, readdir, writeFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const distDir = path.resolve("dist");
const SKIP = new Set(["404", "admin", "dashboard", "login", "signup", "forgot-password", "reset-password", "app-start"]);

if (process.env.PRERENDER === "0") {
  console.log("Prerender: skipped (PRERENDER=0).");
  process.exit(0);
}

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    console.warn("Prerender: skipped (playwright is not installed).");
    process.exit(0);
  }
}

// route "/" -> dist/index.html, "/about" -> dist/about.html
const pages = (await readdir(distDir))
  .filter((f) => f.endsWith(".html") && !SKIP.has(f.slice(0, -5)))
  .map((f) => ({ route: f === "index.html" ? "/" : `/${f.slice(0, -5)}`, file: path.join(distDir, f) }));
const pristine = new Map();
for (const p of pages) pristine.set(p.route, await readFile(p.file, "utf8"));

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml",
  ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".wasm": "application/wasm",
};

// Serves dist/ the way GitHub Pages does (/about -> about.html); page routes
// always get their pristine file.
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const route = url.pathname === "/index.html" ? "/" : url.pathname.replace(/\/$/, "") || "/";
    if (pristine.has(route)) {
      res.writeHead(200, { "Content-Type": MIME[".html"] });
      return res.end(pristine.get(route));
    }
    let file = path.join(distDir, decodeURIComponent(url.pathname));
    if (!file.startsWith(distDir)) throw new Error("outside dist");
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    let info = await stat(file).catch(() => null);
    if (!info && !path.extname(file)) {
      file += ".html";
      info = await stat(file).catch(() => null);
    }
    if (!info || !info.isFile()) {
      res.writeHead(404, { "Content-Type": MIME[".html"] });
      return res.end(await readFile(path.join(distDir, "404.html")).catch(() => ""));
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(500);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const wordCount = (html) =>
  html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

// No script copies in the snapshot, and no entrance-animation styles that would
// leave text invisible (opacity 0 / transforms); React sets its own on mount.
const cleanMarkup = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/\sstyle="([^"]*)"/gi, (match, css) => {
      if (!/opacity:\s*0(?![.\d])|transform:/i.test(css)) return match;
      const kept = css
        .split(";")
        .map((rule) => rule.trim())
        .filter((rule) => rule && !/^(opacity|transform|will-change|filter)\s*:/i.test(rule))
        .join("; ");
      return kept ? ` style="${kept}"` : "";
    });

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Removes the static <head> tag that a Helmet tag replaces (same name, property or rel).
const dropStatic = (html, tag) => {
  const re = new RegExp(`<${tag.kind}\\b(?![^>]*data-rh)[^>]*\\b${tag.attr}="${escapeRe(tag.key)}"[^>]*>\\s*`, "g");
  return html.replace(re, "");
};

let browser;
try {
  browser = await chromium.launch();
} catch (error) {
  console.warn(`Prerender: skipped (browser did not start: ${error.message.split("\n")[0]}).`);
  server.close();
  process.exit(0);
}

const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", locale: "en-US" });
await context.addInitScript(() => {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Storage blocked: nothing to clear.
  }
});
// Block everything that is not the local build: live APIs, analytics, fonts, embeds.
await context.route("**/*", (route) => {
  const url = route.request().url();
  if (url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:")) return route.continue();
  return route.abort();
});

const marker = '<div id="root"></div>';
let written = 0;
const skipped = [];
for (const { route, file } of pages) {
  const original = pristine.get(route);
  const page = await context.newPage();
  try {
    await page.goto(`${origin}${route}`, { waitUntil: "networkidle", timeout: 30000 });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 800) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);

    const rendered = cleanMarkup(await page.$eval("#root", (el) => el.innerHTML));
    const helmet = await page.$$eval("head [data-rh]", (els) =>
      els.map((el) => {
        const kind = el.tagName.toLowerCase();
        const attr = el.hasAttribute("property") ? "property" : el.hasAttribute("name") ? "name" : el.hasAttribute("rel") ? "rel" : "";
        return { kind, attr, key: attr ? el.getAttribute(attr) : "", html: el.outerHTML };
      }),
    );
    const title = await page.title();
    if (!original.includes(marker)) {
      skipped.push(`${route} (no empty #root)`);
      continue;
    }
    if (wordCount(rendered) < 30) {
      skipped.push(`${route} (rendered ${wordCount(rendered)} words)`);
      continue;
    }
    let html = original;
    for (const tag of helmet) if (tag.attr) html = dropStatic(html, tag);
    const safeTitle = title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`);
    const tags = helmet.filter((t) => t.kind !== "title").map((t) => t.html).join("\n    ");
    html = html.replace("</head>", `    ${tags}\n  </head>`).replace(marker, `<div id="root">${rendered}</div>`);
    await writeFile(file, html, "utf8");
    written += 1;
  } catch (error) {
    skipped.push(`${route} (${error.message.split("\n")[0]})`);
  } finally {
    await page.close();
  }
}

await browser.close();
server.close();
console.log(`Prerender: wrote full HTML for ${written} of ${pages.length} pages.`);
if (skipped.length) console.warn(`Prerender: kept the plain file for ${skipped.length}: ${skipped.join("; ")}`);
