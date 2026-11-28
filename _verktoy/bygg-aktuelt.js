#!/usr/bin/env node
/*
 * Bygger «Aktuelt»-seksjonen i index.html fra data/aktuelt.json.
 * Resultatet er ren HTML, så siden fungerer uten JavaScript hos besøkende.
 *
 *   node _verktoy/bygg-aktuelt.js          skriver inn i index.html
 *   node _verktoy/bygg-aktuelt.js --sjekk  feiler hvis index.html ikke er oppdatert
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROT = path.join(__dirname, "..");
const DATA = path.join(ROT, "data", "aktuelt.json");
const SIDE = path.join(ROT, "index.html");
const START = "<!-- AKTUELT:START -->";
const SLUTT = "<!-- AKTUELT:SLUTT -->";
const MND = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function lesData() {
  const d = JSON.parse(fs.readFileSync(DATA, "utf8"));
  if (!Array.isArray(d.saker)) throw new Error("data/aktuelt.json mangler listen «saker».");
  d.saker.forEach((s, i) => {
    const hvor = `sak ${i + 1} («${s.tittel || "uten tittel"}»)`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.dato || "")) throw new Error(`${hvor}: dato må være ÅÅÅÅ-MM-DD.`);
    if (!s.tittel || !s.tekst) throw new Error(`${hvor}: tittel og tekst er påkrevd.`);
    if (s.lenke && !s.lenketekst) throw new Error(`${hvor}: lenke krever lenketekst.`);
    if (s.lenke && !/^(https:\/\/|#|[a-z0-9-]+\.html)/i.test(s.lenke)) throw new Error(`${hvor}: lenken må starte med https://, # eller være en lokal .html-side.`);
  });
  return d;
}

function lagHtml(d) {
  const saker = [...d.saker].sort((a, b) => b.dato.localeCompare(a.dato)).slice(0, d.maks || 3);
  const inn = "        ";
  if (!saker.length) return `${inn}<p>Ingen aktuelle saker akkurat nå.</p>`;
  const kort = saker.map((s) => {
    const [aar, m, dag] = s.dato.split("-").map(Number);
    const ekstern = /^https:\/\//.test(s.lenke || "");
    const lenke = s.lenke
      ? `\n${inn}    <a href="${esc(s.lenke)}"${ekstern ? ' rel="noopener"' : ""}>${esc(s.lenketekst)}</a>`
      : "";
    return `${inn}  <li class="aktuelt__sak">
${inn}    <time datetime="${s.dato}">${dag}. ${MND[m - 1]} ${aar}</time>
${inn}    <h3>${esc(s.tittel)}</h3>
${inn}    <p>${esc(s.tekst)}</p>${lenke}
${inn}  </li>`;
  });
  return `${inn}<ul class="aktuelt__liste">\n${kort.join("\n")}\n${inn}</ul>`;
}

function byggSide() {
  const html = fs.readFileSync(SIDE, "utf8");
  const a = html.indexOf(START), b = html.indexOf(SLUTT);
  if (a < 0 || b < a) throw new Error("Fant ikke AKTUELT-markørene i index.html.");
  return html.slice(0, a + START.length) + "\n" + lagHtml(lesData()) + "\n        " + html.slice(b);
}

try {
  const ny = byggSide();
  if (process.argv.includes("--sjekk")) {
    if (ny !== fs.readFileSync(SIDE, "utf8")) {
      console.error("✗ Aktuelt i index.html er ikke oppdatert. Kjør: node _verktoy/bygg-aktuelt.js");
      process.exit(1);
    }
    console.log("✓ Aktuelt er oppdatert");
  } else {
    fs.writeFileSync(SIDE, ny);
    console.log("✓ Aktuelt bygget inn i index.html");
  }
} catch (e) {
  console.error("✗ " + e.message);
  process.exit(1);
}
