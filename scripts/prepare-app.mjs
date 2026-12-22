// Copies the site build (dist) to dist-app for the Android app, without files only the website needs.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const src = "dist";
const out = "dist-app";
if (!existsSync(join(src, "index.html"))) {
  console.error("prepare-app: run `vite build --mode app` first");
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });

// website-only: token sale and campaign pages, GitHub Pages files, SEO, social share images, per-route copies of index.html
const skipNames = new Set([".well-known", ".nojekyll", "CNAME", "404.html", "robots.txt", "sitemap.xml", "og", "social", "sw.js", "manifest.webmanifest", "buy-pride", "campaign", "auction", "capsule", "vote", "hunt", "honest-critique"]);

cpSync(src, out, {
  recursive: true,
  filter: (path) => {
    const rel = path.slice(src.length + 1);
    if (!rel) return true;
    const top = rel.split(/[\\/]/)[0];
    if (skipNames.has(top)) return false;
    // dist/<route>.html are copies of index.html written by spa-routes.mjs
    if (!rel.includes("/") && !rel.includes("\\") && rel.endsWith(".html") && rel !== "index.html") return false;
    return true;
  },
});

// The app may take payments only through the store: stop if any other way to pay got into the bundle.
const forbidden = /LT60 ?3250|REVOLT21|buy\.stripe\.com|checkout\.revolut\.com|paypal\.com\/ncp|buy-pride|0x523da324/i;
const paid = readdirSync(out, { recursive: true })
  .map((f) => join(out, String(f)))
  .filter((p) => /\.(js|html|json|css|txt|md)$/.test(p) && forbidden.test(readFileSync(p, "utf8")));
if (paid.length) {
  console.error("prepare-app: payment details found in " + paid.join(", "));
  process.exit(1);
}

const size = (dir) =>
  readdirSync(dir).reduce((n, f) => {
    const p = join(dir, f);
    const s = statSync(p);
    return n + (s.isDirectory() ? size(p) : s.size);
  }, 0);
console.log(`prepare-app: dist ${(size(src) / 1e6).toFixed(1)} MB -> dist-app ${(size(out) / 1e6).toFixed(1)} MB`);
