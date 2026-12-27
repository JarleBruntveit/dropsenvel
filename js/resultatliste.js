/* Dropsen Vel – felles visning av resultatlister fra petanqueturneringer.
 * Brukes både av resultatavla i nettleseren (window.DropsenResultat)
 * og av byggeskriptet _verktoy/bygg-resultater.js (require).
 *
 * Resultatformat (lages av «Last ned resultatfil» i resultatavla):
 * { type: "dropsen-resultat", v: 1, navn, dato: "ÅÅÅÅ-MM-DD", antallLag,
 *   sluttspill: [{ navn, ferdig, plasseringer: [{ plass, lag: [..] }], runder: [{ navn, kamper: [{ a, b, pa, pb }] }] }],
 *   puljer: [{ navn, tabell: [{ lag, k, s, t, for, mot }] }] }
 */
(function (rot, fabrikk) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = fabrikk();
  else rot.DropsenResultat = fabrikk();
})(this, function () {
  "use strict";

  var MND = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
  var MEDALJE = { 1: "🥇", 2: "🥈", 3: "🥉" };

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function datoTekst(iso) {
    var d = String(iso || "").split("-").map(Number);
    return d.length === 3 && d[1] ? d[2] + ". " + MND[d[1] - 1] + " " + d[0] : "";
  }

  function slug(res) {
    return (res.dato + "-" + res.navn).toLowerCase()
      .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function lagListe(lag) {
    return lag.length <= 2 ? lag.join(" og ") : lag.slice(0, -1).join(", ") + " og " + lag[lag.length - 1];
  }

  function kampTekst(k) {
    return k.a + " " + k.pa + "–" + k.pb + " " + k.b;
  }

  /* Sjekker at en resultatfil har riktig form. Kaster Error med norsk forklaring. */
  function valider(res, hvor) {
    hvor = hvor || "resultatet";
    if (!res || res.type !== "dropsen-resultat") throw new Error(hvor + ": er ikke en resultatfil fra resultatavla.");
    if (!res.navn) throw new Error(hvor + ": mangler navn.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(res.dato || "")) throw new Error(hvor + ": dato må være ÅÅÅÅ-MM-DD.");
    if (!Array.isArray(res.sluttspill) || !Array.isArray(res.puljer)) throw new Error(hvor + ": mangler sluttspill eller puljer.");
    res.sluttspill.forEach(function (s) {
      if (!s.navn || !Array.isArray(s.plasseringer) || !Array.isArray(s.runder)) throw new Error(hvor + ": sluttspillet «" + (s.navn || "?") + "» er ufullstendig.");
    });
    return res;
  }

  /* HTML for én turnering. opt.h = overskriftsnivå (2 eller 3), opt.id = valgfri id på artikkelen */
  function lagHtml(res, opt) {
    opt = opt || {};
    var h = opt.h || 2, h2 = "h" + h, h3 = "h" + (h + 1);
    var html = '<article class="resultat"' + (opt.id ? ' id="' + esc(opt.id) + '"' : "") + ">" +
      "<" + h2 + ' class="resultat__tittel">' + esc(res.navn) + "</" + h2 + ">" +
      '<p class="resultat__meta"><time datetime="' + esc(res.dato) + '">' + datoTekst(res.dato) + "</time>" +
      (res.antallLag ? " · " + res.antallLag + " lag" : "") + "</p>";

    res.sluttspill.forEach(function (s) {
      html += '<section class="resultat__del"><' + h3 + ">" + esc(s.navn) + (s.ferdig ? "" : " (ikke ferdig)") + "</" + h3 + ">";
      if (s.plasseringer.length) {
        html += '<ol class="resultat__plasser">';
        s.plasseringer.forEach(function (p) {
          html += '<li class="resultat__plass resultat__plass--' + Math.min(p.plass, 4) + '"><span class="resultat__nr">' +
            (MEDALJE[p.plass] ? '<span aria-hidden="true">' + MEDALJE[p.plass] + "</span> " : "") + p.plass + ".</span> " +
            '<span class="resultat__lag">' + esc(lagListe(p.lag)) + "</span>" + (p.lag.length > 1 ? ' <span class="resultat__delt">(delt)</span>' : "") + "</li>";
        });
        html += "</ol>";
      }
      var runder = s.runder.filter(function (r) { return r.kamper.length; });
      if (runder.length) {
        html += '<dl class="resultat__runder">';
        runder.slice().reverse().forEach(function (r) {
          html += "<div><dt>" + esc(r.navn) + "</dt><dd>" + r.kamper.map(function (k) {
            var aVant = k.pa > k.pb;
            return '<span class="resultat__kamp"><span class="' + (aVant ? "er-vinner" : "") + '">' + esc(k.a) + "</span> " + k.pa + "–" + k.pb +
              ' <span class="' + (aVant ? "" : "er-vinner") + '">' + esc(k.b) + "</span></span>";
          }).join("") + "</dd></div>";
        });
        html += "</dl>";
      }
      html += "</section>";
    });

    if (res.puljer.length) {
      html += '<details class="resultat__puljer"><summary>Puljespillet</summary><div class="resultat__puljeliste">';
      res.puljer.forEach(function (p) {
        html += '<div class="resultat__tabell-ramme"><table class="resultat__tabell"><caption>' + esc(p.navn) + "</caption>" +
          '<thead><tr><th scope="col">#</th><th scope="col" class="resultat__venstre">Lag</th><th scope="col"><abbr title="Seire">S</abbr></th>' +
          '<th scope="col"><abbr title="Tap">T</abbr></th><th scope="col">Poeng</th><th scope="col">+/–</th></tr></thead><tbody>';
        p.tabell.forEach(function (r, i) {
          var diff = r.for - r.mot;
          html += "<tr><td>" + (i + 1) + '</td><td class="resultat__venstre">' + esc(r.lag) + "</td><td>" + r.s + "</td><td>" + r.t +
            "</td><td>" + r.for + "–" + r.mot + "</td><td>" + (diff > 0 ? "+" : "") + diff + "</td></tr>";
        });
        html += "</tbody></table></div>";
      });
      html += "</div></details>";
    }
    return html + "</article>";
  }

  /* Ren tekst, klar til å lime inn på Facebook */
  function lagTekst(res) {
    var linjer = ["🏆 Resultater: " + res.navn, datoTekst(res.dato) + (res.antallLag ? " · " + res.antallLag + " lag" : ""), ""];
    res.sluttspill.forEach(function (s) {
      linjer.push(s.navn.toUpperCase() + (s.ferdig ? "" : " (ikke ferdig)"));
      s.plasseringer.forEach(function (p) {
        linjer.push((MEDALJE[p.plass] || "  ") + " " + p.plass + ". " + lagListe(p.lag) + (p.lag.length > 1 ? " (delt)" : ""));
      });
      var finale = s.runder.length ? s.runder[s.runder.length - 1] : null;
      if (finale && finale.kamper.length) linjer.push("Finale: " + kampTekst(finale.kamper[0]));
      linjer.push("");
    });
    return linjer.join("\n").trim();
  }

  return { esc: esc, datoTekst: datoTekst, slug: slug, valider: valider, lagHtml: lagHtml, lagTekst: lagTekst };
});
