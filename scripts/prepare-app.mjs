// Copies the site build (dist) to dist-app for the Android app, without files only the website needs.
import { cpSync, existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const src = "dist";
const out = "dist-app";
if (!existsSync(join(src, "index.html"))) {
  console.error("prepare-app: run `npm run build` first");
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });

// website-only: GitHub Pages files, SEO, social share images, per-route copies of index.html
const skipNames = new Set([".well-known", ".nojekyll", "CNAME", "404.html", "robots.txt", "sitemap.xml", "og", "social", "sw.js", "manifest.webmanifest"]);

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

const size = (dir) =>
  readdirSync(dir).reduce((n, f) => {
    const p = join(dir, f);
    const s = statSync(p);
    return n + (s.isDirectory() ? size(p) : s.size);
  }, 0);
console.log(`prepare-app: dist ${(size(src) / 1e6).toFixed(1)} MB -> dist-app ${(size(out) / 1e6).toFixed(1)} MB`);
