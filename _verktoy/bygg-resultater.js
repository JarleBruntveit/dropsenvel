#!/usr/bin/env node
/*
 * Bygger resultater.html fra data/resultater.json. Resultatfilene lages av
 * «Last ned resultatfil» i resultatavla. Visningen deles med avla (js/resultatliste.js),
 * og resultatet er ren HTML, så siden fungerer uten JavaScript.
 *
 *   node _verktoy/bygg-resultater.js                 skriver inn i resultater.html
 *   node _verktoy/bygg-resultater.js --sjekk         feiler hvis resultater.html ikke er oppdatert
 *   node _verktoy/bygg-resultater.js --legg-til FIL  legger en resultatfil inn i data/resultater.json og bygger
 */
"use strict";
const fs = require("fs");
const path = require("path");
const R = require("../js/resultatliste.js");

const ROT = path.join(__dirname, "..");
const DATA = path.join(ROT, "data", "resultater.json");
const SIDE = path.join(ROT, "resultater.html");
const START = "<!-- RESULTATER:START -->";
const SLUTT = "<!-- RESULTATER:SLUTT -->";

function lesData() {
  const d = JSON.parse(fs.readFileSync(DATA, "utf8"));
  if (!Array.isArray(d.turneringer)) throw new Error("data/resultater.json mangler listen «turneringer».");
  const sett = new Set();
  d.turneringer.forEach((t, i) => {
    R.valider(t, `turnering ${i + 1} («${(t && t.navn) || "uten navn"}»)`);
    const id = R.slug(t);
    if (sett.has(id)) throw new Error(`To turneringer har samme navn og dato: ${t.navn} ${t.dato}.`);
    sett.add(id);
  });
  return d;
}

function lagHtml(d) {
  const inn = "        ";
  const liste = [...d.turneringer].sort((a, b) => b.dato.localeCompare(a.dato));
  if (!liste.length) return `${inn}<p class="resultater__tom">Ingen resultater er publisert ennå. De kommer her etter neste turnering.</p>`;
  return liste.map((t) => inn + R.lagHtml(t, { h: 2, id: R.slug(t) })).join("\n");
}

function byggSide() {
  const html = fs.readFileSync(SIDE, "utf8");
  const a = html.indexOf(START), b = html.indexOf(SLUTT);
  if (a < 0 || b < a) throw new Error("Fant ikke RESULTATER-markørene i resultater.html.");
  return html.slice(0, a + START.length) + "\n" + lagHtml(lesData()) + "\n        " + html.slice(b);
}

try {
  const i = process.argv.indexOf("--legg-til");
  if (i > -1) {
    const fil = process.argv[i + 1];
    if (!fil) throw new Error("Skriv hvilken resultatfil som skal legges til.");
    const ny = R.valider(JSON.parse(fs.readFileSync(fil, "utf8")), path.basename(fil));
    const d = JSON.parse(fs.readFileSync(DATA, "utf8"));
    d.turneringer = d.turneringer.filter((t) => R.slug(t) !== R.slug(ny));
    d.turneringer.unshift(ny);
    fs.writeFileSync(DATA, JSON.stringify(d, null, 2) + "\n");
    console.log(`✓ La til «${ny.navn}» (${ny.dato}). Lenke: resultater.html#${R.slug(ny)}`);
  }
  const ny = byggSide();
  if (process.argv.includes("--sjekk")) {
    if (ny !== fs.readFileSync(SIDE, "utf8")) {
      console.error("✗ resultater.html er ikke oppdatert. Kjør: node _verktoy/bygg-resultater.js");
      process.exit(1);
    }
    console.log("✓ Resultater er oppdatert");
  } else {
    fs.writeFileSync(SIDE, ny);
    console.log("✓ Resultater bygget inn i resultater.html");
  }
} catch (e) {
  console.error("✗ " + e.message);
  process.exit(1);
}
