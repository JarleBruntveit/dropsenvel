#!/usr/bin/env node
/*
 * Kvalitetskontroll for dropsenvel.no. Kjøres automatisk på hver pull request,
 * og kan kjøres lokalt:  node _verktoy/sjekk.js
 * Ingen avhengigheter – bare Node.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROT = path.join(__dirname, "..");
const feil = [];
const ok = (m) => console.log("✓ " + m);
const fy = (fil, m) => feil.push(`${fil}: ${m}`);

// Publiserte HTML-sider (mapper som starter med _ eller . publiseres ikke)
function finnHtml(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith("_") || e.name.startsWith(".") || e.name === "node_modules") return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? finnHtml(p) : e.name.endsWith(".html") ? [p] : [];
  });
}

const sider = finnHtml(ROT);
const PAAKREVD = ["CNAME", "index.html", "personvern.html", "robots.txt", "sitemap.xml", "favicon.svg"];
PAAKREVD.forEach((f) => { if (!fs.existsSync(path.join(ROT, f))) fy(f, "mangler"); });

const cname = fs.existsSync(path.join(ROT, "CNAME")) ? fs.readFileSync(path.join(ROT, "CNAME"), "utf8").trim() : "";
if (cname && cname !== "www.dropsenvel.no") fy("CNAME", `skal være www.dropsenvel.no, er «${cname}»`);

for (const fil of sider) {
  const rel = path.relative(ROT, fil);
  const html = fs.readFileSync(fil, "utf8");
  const dir = path.dirname(fil);

  // Grunnstruktur
  if (!/^<!DOCTYPE html>/i.test(html)) fy(rel, "mangler <!DOCTYPE html>");
  if (!/<html lang="nb">/.test(html)) fy(rel, 'mangler <html lang="nb">');
  if (!/<title>[^<]{5,}<\/title>/.test(html)) fy(rel, "mangler <title>");
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) fy(rel, "mangler meta description");
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fy(rel, `skal ha nøyaktig én <h1>, har ${h1}`);

  // Bilder: alt-tekst, størrelse, og at fila finnes
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\balt="[^"]+"/.test(tag)) fy(rel, `bilde uten alt-tekst: ${tag.slice(0, 80)}`);
    if (!/\bwidth="\d+"/.test(tag) || !/\bheight="\d+"/.test(tag)) fy(rel, `bilde uten width/height: ${tag.slice(0, 80)}`);
  }

  // Lokale lenker og ressurser skal finnes
  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  const srcset = [...html.matchAll(/\b(?:srcset|imagesrcset)="([^"]+)"/g)]
    .flatMap((m) => m[1].split(",").map((s) => s.trim().split(/\s+/)[0]));
  for (const r of [...refs, ...srcset]) {
    if (/^(https?:|mailto:|tel:|data:)/.test(r)) continue;
    if (r.startsWith("#")) {
      const id = r.slice(1);
      if (id && !new RegExp(`id="${id}"`).test(html)) fy(rel, `intern lenke til #${id} som ikke finnes`);
      continue;
    }
    const [filDel, anker] = r.split("#");
    const mål = path.join(dir, filDel);
    if (!fs.existsSync(mål)) { fy(rel, `lenker til fil som mangler: ${r}`); continue; }
    if (anker && filDel.endsWith(".html") && !fs.readFileSync(mål, "utf8").includes(`id="${anker}"`))
      fy(rel, `lenker til #${anker} i ${filDel}, som ikke finnes`);
  }

  // Kontaktinfo og forbudt innhold
  if (/post@dropsenvel\.no/.test(html)) fy(rel, "bruker gammel e-post post@dropsenvel.no – skal være dropsenvel@gmail.com");
  if (/lorem ipsum/i.test(html)) fy(rel, "inneholder lorem ipsum");
}
ok(`${sider.length} HTML-sider kontrollert`);

// JavaScript: ingen console.log, og e-post stemmer
for (const js of fs.readdirSync(path.join(ROT, "js")).filter((f) => f.endsWith(".js"))) {
  const kode = fs.readFileSync(path.join(ROT, "js", js), "utf8");
  if (/console\.log/.test(kode)) fy(`js/${js}`, "inneholder console.log");
  if (/post@dropsenvel\.no/.test(kode)) fy(`js/${js}`, "bruker gammel e-post");
}

// Strukturerte data skal være gyldig JSON
for (const fil of sider) {
  for (const m of fs.readFileSync(fil, "utf8").matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { fy(path.relative(ROT, fil), "ugyldig JSON-LD: " + e.message); }
  }
}

// Bildestørrelse: hold siden rask
for (const f of fs.readdirSync(path.join(ROT, "img"))) {
  const kb = fs.statSync(path.join(ROT, "img", f)).size / 1024;
  if (kb > 700) fy(`img/${f}`, `er ${Math.round(kb)} KB – maks 700 KB. Gjør bildet mindre.`);
  if (/\.(jpe?g|png)$/i.test(f) && !/^og-[a-z0-9-]+\.jpg$/.test(f)) fy(`img/${f}`, "bruk WebP på siden (bare og-bilder, og-*.jpg, kan være JPG)");
}

// Sitemap skal ha med alle sider
const sitemap = fs.readFileSync(path.join(ROT, "sitemap.xml"), "utf8");
for (const fil of sider) {
  const rel = path.relative(ROT, fil).replace(/\\/g, "/");
  const url = rel === "index.html" ? "https://www.dropsenvel.no/" : `https://www.dropsenvel.no/${rel}`;
  if (!sitemap.includes(`<loc>${url}</loc>`)) fy("sitemap.xml", `mangler ${url}`);
}

// Aktuelt skal være bygget fra data/aktuelt.json
try {
  execFileSync(process.execPath, [path.join(__dirname, "bygg-aktuelt.js"), "--sjekk"], { stdio: "pipe" });
  ok("Aktuelt er oppdatert");
} catch (e) {
  fy("index.html", (e.stderr || "").toString().trim() || "Aktuelt er ikke oppdatert");
}

// Resultater skal være bygget fra data/resultater.json
try {
  execFileSync(process.execPath, [path.join(__dirname, "bygg-resultater.js"), "--sjekk"], { stdio: "pipe" });
  ok("Resultater er oppdatert");
} catch (e) {
  fy("resultater.html", (e.stderr || "").toString().trim() || "Resultater er ikke oppdatert");
}

if (feil.length) {
  console.error(`\n✗ ${feil.length} feil:\n` + feil.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
ok("Alt i orden");
