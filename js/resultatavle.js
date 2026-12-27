/* Dropsen Vel – resultatavle for petanqueturneringer (puljer + sluttspill).
 * Alt lagres bare i nettleseren på denne enheten (localStorage). Ingenting sendes noe sted.
 * Rangering i puljer: seire → poengdifferanse → innbyrdes oppgjør → poeng scoret.
 */
(function () {
  "use strict";

  var NOKKEL = "dropsen-resultatavle-v1";
  var MAKS = 13;
  var rot = document.getElementById("avle");
  if (!rot) return;

  var S = les();
  var lagringOk = true;
  var bekreftSlett = false;

  /* ---------- Lagring ---------- */
  function les() {
    try {
      var r = window.localStorage.getItem(NOKKEL);
      return r ? JSON.parse(r) : null;
    } catch (e) { return null; }
  }
  function lagre() {
    try {
      if (S) window.localStorage.setItem(NOKKEL, JSON.stringify(S));
      else window.localStorage.removeItem(NOKKEL);
      lagringOk = true;
    } catch (e) { lagringOk = false; }
  }

  /* ---------- Hjelpere ---------- */
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lagNavn(id) {
    for (var i = 0; i < S.lag.length; i++) if (S.lag[i].id === id) return S.lag[i].navn;
    return "?";
  }
  function stokk(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function harRes(k) { return k && typeof k.pa === "number" && typeof k.pb === "number"; }
  function bokstav(i) { return String.fromCharCode(65 + i); }

  /* Alle mot alle med «sirkelmetoden»: gir runder der ingen spiller to ganger samtidig */
  function lagKamper(lag, prefiks) {
    var l = lag.slice();
    if (l.length % 2) l.push(null);
    var n = l.length, kamper = [], nr = 0;
    for (var r = 0; r < n - 1; r++) {
      for (var i = 0; i < n / 2; i++) {
        var a = l[i], b = l[n - 1 - i];
        if (a !== null && b !== null) kamper.push({ id: prefiks + "-" + (nr++), r: r + 1, a: a, b: b });
      }
      l.splice(1, 0, l.pop());
    }
    return kamper;
  }

  /* ---------- Puljetabell ---------- */
  function tabell(p) {
    var rader = {};
    p.lag.forEach(function (id) { rader[id] = { id: id, k: 0, v: 0, t: 0, for: 0, mot: 0 }; });
    p.kamper.forEach(function (k) {
      if (!harRes(k)) return;
      var a = rader[k.a], b = rader[k.b];
      a.k++; b.k++;
      a.for += k.pa; a.mot += k.pb; b.for += k.pb; b.mot += k.pa;
      if (k.pa > k.pb) { a.v++; b.t++; } else { b.v++; a.t++; }
    });
    var liste = Object.keys(rader).map(function (k) { return rader[k]; });
    function innbyrdes(gruppe) {
      var ids = gruppe.map(function (r) { return r.id; }), v = {};
      ids.forEach(function (id) { v[id] = 0; });
      p.kamper.forEach(function (k) {
        if (harRes(k) && ids.indexOf(k.a) > -1 && ids.indexOf(k.b) > -1) v[k.pa > k.pb ? k.a : k.b]++;
      });
      return v;
    }
    liste.sort(function (x, y) { return (y.v - x.v) || ((y.for - y.mot) - (x.for - x.mot)); });
    // Innbyrdes oppgjør mellom lag som står likt på seire og differanse
    var ut = [], i = 0;
    while (i < liste.length) {
      var j = i + 1;
      while (j < liste.length && liste[j].v === liste[i].v && (liste[j].for - liste[j].mot) === (liste[i].for - liste[i].mot)) j++;
      var gruppe = liste.slice(i, j);
      if (gruppe.length > 1) {
        var iv = innbyrdes(gruppe);
        gruppe.sort(function (x, y) { return (iv[y.id] - iv[x.id]) || (y.for - x.for); });
      }
      ut = ut.concat(gruppe);
      i = j;
    }
    return ut;
  }
  function puljeFerdig(p) { return p.kamper.every(harRes); }

  /* ---------- Sluttspill ---------- */
  function seedRekkefolge(n) {
    var r = [1];
    while (r.length < n) {
      var m = r.length * 2 + 1, ny = [];
      r.forEach(function (s) { ny.push(s, m - s); });
      r = ny;
    }
    return r;
  }
  function nestePotens(n) { var s = 1; while (s < n) s *= 2; return s; }

  /* lagListe: [{id, pulje}] i seedet rekkefølge. Returnerer plasseringen i treet (null = fri runde). */
  function plasser(lagListe) {
    var n = nestePotens(Math.max(lagListe.length, 2));
    var plass = seedRekkefolge(n).map(function (s) { return lagListe[s - 1] || null; });
    // Unngå at lag fra samme pulje møtes i første runde
    for (var i = 0; i < plass.length; i += 2) {
      var a = plass[i], b = plass[i + 1];
      if (!a || !b || a.pulje !== b.pulje) continue;
      for (var j = 0; j < plass.length; j += 2) {
        if (j === i) continue;
        var c = plass[j], d = plass[j + 1];
        if (!c || !d) continue;
        if (c.pulje !== b.pulje && d.pulje !== a.pulje) {
          plass[i + 1] = d; plass[j + 1] = b; break;
        }
      }
    }
    return plass.map(function (x) { return x ? x.id : null; });
  }

  function rundeNavn(antallKamper) {
    return { 1: "Finale", 2: "Semifinaler", 4: "Kvartfinaler", 8: "Åttedelsfinaler" }[antallKamper] || ("Runde med " + antallKamper * 2 + " lag");
  }

  /* Bygger hele treet fra startplasseringen og lagrede resultater */
  function tre(navn) {
    var start = S.sluttspill[navn];
    if (!start || start.length < 2) return null;
    var runder = [], forrige = null;
    var antall = start.length / 2;
    for (var r = 0; antall >= 1; r++, antall /= 2) {
      var kamper = [];
      for (var i = 0; i < antall; i++) {
        var a, b;
        if (r === 0) { a = start[2 * i]; b = start[2 * i + 1]; }
        else { a = forrige[2 * i].vinner; b = forrige[2 * i + 1].vinner; }
        var nokkel = navn + "-" + r + "-" + i;
        var lagret = S.sluttspill.res[nokkel];
        var k = { nokkel: nokkel, a: a, b: b, fri: r === 0 && (a === null || b === null) };
        if (lagret && lagret.a === a && lagret.b === b && harRes(lagret)) { k.pa = lagret.pa; k.pb = lagret.pb; }
        if (k.fri) k.vinner = a === null ? b : a;
        else if (harRes(k)) k.vinner = k.pa > k.pb ? a : b;
        kamper.push(k);
      }
      runder.push(kamper);
      forrige = kamper;
    }
    return runder;
  }

  function startSluttspill() {
    var tabeller = S.puljer.map(tabell);
    var maksPlass = Math.max.apply(null, tabeller.map(function (t) { return t.length; }));
    function nivaa(fra, til) {
      var ut = [];
      for (var plass = fra; plass < til && plass < maksPlass; plass++) {
        var rad = [];
        tabeller.forEach(function (t, pi) { if (t[plass]) rad.push({ id: t[plass].id, pulje: pi, r: t[plass] }); });
        rad.sort(function (x, y) { return (y.r.v - x.r.v) || ((y.r.for - y.r.mot) - (x.r.for - x.r.mot)) || (y.r.for - x.r.for); });
        ut = ut.concat(rad);
      }
      return ut;
    }
    var aLag = nivaa(0, S.videre);
    var bLag = S.medB ? nivaa(S.videre, maksPlass) : [];
    S.sluttspill = { A: plasser(aLag), B: bLag.length >= 2 ? plasser(bLag) : null, res: {} };
    S.fase = "sluttspill";
    lagre();
  }

  /* ---------- Resultatliste ---------- */
  function lokalDato() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* Plasseringer i et tre: vinner, finalist, så taperne i hver runde bakover (delt plass) */
  function plasseringer(runder) {
    var ut = [], finale = runder[runder.length - 1][0];
    if (finale.vinner === undefined || finale.vinner === null) return ut;
    ut.push({ plass: 1, lag: [lagNavn(finale.vinner)] });
    var neste = 2;
    for (var r = runder.length - 1; r >= 0; r--) {
      var tapere = runder[r].filter(function (k) { return !k.fri && harRes(k); })
        .map(function (k) { return lagNavn(k.vinner === k.a ? k.b : k.a); });
      if (!tapere.length) continue;
      ut.push({ plass: neste, lag: tapere });
      neste += tapere.length;
    }
    return ut;
  }

  function lagResultat() {
    var deler = [];
    ["A", "B"].forEach(function (navn) {
      var runder = S.sluttspill && S.sluttspill[navn] ? tre(navn) : null;
      if (!runder) return;
      var finale = runder[runder.length - 1][0];
      deler.push({
        navn: navn === "A" ? (S.sluttspill.B ? "A-sluttspill" : "Sluttspill") : "B-sluttspill",
        ferdig: finale.vinner !== undefined && finale.vinner !== null,
        plasseringer: plasseringer(runder),
        runder: runder.map(function (kamper) {
          return { navn: rundeNavn(kamper.length), kamper: kamper.filter(function (k) { return !k.fri && harRes(k); })
            .map(function (k) { return { a: lagNavn(k.a), b: lagNavn(k.b), pa: k.pa, pb: k.pb }; }) };
        })
      });
    });
    var ferdig = deler.length ? deler.every(function (d) { return d.ferdig; }) : S.puljer.every(puljeFerdig);
    return {
      type: "dropsen-resultat", v: 1, navn: S.navn, dato: S.dato || lokalDato(), antallLag: S.lag.length,
      ferdig: ferdig,
      sluttspill: deler,
      puljer: S.puljer.map(function (p) {
        return { navn: p.navn, tabell: tabell(p).map(function (r) {
          return { lag: lagNavn(r.id), k: r.k, s: r.v, t: r.t, for: r.for, mot: r.mot };
        }) };
      })
    };
  }

  function filnavn(res, ending) {
    return "resultater-" + window.DropsenResultat.slug(res) + "." + ending;
  }

  function lastNed(blob, navn) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = navn;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function meld(tekst) {
    var st = document.getElementById("resultat-status");
    if (st) st.textContent = tekst;
  }

  function kopierTekst(tekst) {
    function reserve() {
      var felt = document.getElementById("resultat-tekst");
      if (felt) { felt.hidden = false; felt.value = tekst; felt.focus(); felt.select(); }
      meld("Teksten er markert. Kopier den med Ctrl+C (eller hold fingeren på den på mobil).");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tekst).then(function () { meld("Teksten er kopiert. Lim den inn i et innlegg på Facebook."); }, reserve);
    } else reserve();
  }

  /* Resultatbilde 1080 × 1350 (Facebook/Instagram stående), i sidens farger */
  function lagBilde(res, ferdig) {
    var css = getComputedStyle(document.documentElement);
    function farge(v) { return css.getPropertyValue(v).trim(); }
    var F = { bak: farge("--gronn-mork"), gronn: farge("--gronn"), gul: farge("--gul"), hvit: farge("--hvit"), lys: farge("--gronn-lys") };
    var font = css.getPropertyValue("--font-tittel").trim() || "system-ui, sans-serif";
    var B = 1080, H = 1350, M = 80;
    var c = document.createElement("canvas");
    c.width = B; c.height = H;
    var g = c.getContext("2d");

    function brytLinjer(tekst, maksBredde) {
      var ord = String(tekst).split(" "), linjer = [], linje = "";
      ord.forEach(function (o) {
        var forsok = linje ? linje + " " + o : o;
        if (g.measureText(forsok).width > maksBredde && linje) { linjer.push(linje); linje = o; } else linje = forsok;
      });
      if (linje) linjer.push(linje);
      return linjer;
    }

    // Innhold: overskrift + per sluttspill topp 3 og finale. Skaler ned hvis det ikke får plass.
    var forBred = false;
    function tegnAlt(skala, tegn) {
      var y = M;
      forBred = false;
      function tekst(t, str, vekt, fargeV, x, maks) {
        g.font = vekt + " " + Math.round(str * skala) + "px " + font;
        var linjer = brytLinjer(t, maks || (B - 2 * M));
        // Store titler/rader skal holde seg på én linje per ord-gruppe og innenfor margen
        if (linjer.length > (str >= 70 ? 2 : 1) || linjer.some(function (l) { return g.measureText(l).width > B - 2 * M; })) forBred = true;
        linjer.forEach(function (l) {
          y += Math.round(str * skala * 1.15);
          if (tegn) { g.fillStyle = fargeV; g.fillText(l, x || M, y); }
        });
      }
      if (tegn) {
        g.fillStyle = F.bak; g.fillRect(0, 0, B, H);
        g.fillStyle = F.gul; g.fillRect(0, 0, B, 16);
      }
      tekst("PETANQUE PÅ DROPSEN", 30, "700", F.gul);
      y += 10 * skala;
      tekst(res.navn, 76, "800", F.hvit);
      y += 6 * skala;
      tekst(window.DropsenResultat.datoTekst(res.dato) + " · " + res.antallLag + " lag", 34, "500", F.lys);
      res.sluttspill.forEach(function (s) {
        y += 56 * skala;
        tekst(s.navn.toUpperCase(), 30, "700", F.gul);
        y += 8 * skala;
        s.plasseringer.filter(function (p) { return p.plass <= 3; }).forEach(function (p) {
          var med = { 1: "🥇", 2: "🥈", 3: "🥉" }[p.plass];
          tekst(med + "  " + p.lag.join(" og "), p.plass === 1 ? 58 : 44, p.plass === 1 ? "800" : "600", F.hvit);
          y += 8 * skala;
        });
        var finale = s.runder.length ? s.runder[s.runder.length - 1].kamper[0] : null;
        if (finale) tekst("Finale: " + finale.a + " " + finale.pa + "–" + finale.pb + " " + finale.b, 30, "500", F.lys);
      });
      // Uten sluttspill: tabellene
      if (!res.sluttspill.length) {
        res.puljer.forEach(function (p) {
          y += 56 * skala;
          tekst((res.puljer.length === 1 ? "TABELL" : p.navn.toUpperCase()), 30, "700", F.gul);
          y += 8 * skala;
          p.tabell.slice(0, 8).forEach(function (r, i) {
            var diff = r.for - r.mot;
            var med = res.puljer.length === 1 ? ({ 0: "🥇", 1: "🥈", 2: "🥉" }[i] || (i + 1) + ".") : (i + 1) + ".";
            tekst(med + "  " + r.lag + "   " + r.s + (r.s === 1 ? " seier" : " seire") + " · " + (diff > 0 ? "+" : "") + diff,
              i === 0 ? 52 : 40, i === 0 ? "800" : "600", F.hvit);
            y += 6 * skala;
          });
        });
      }
      if (tegn) {
        g.fillStyle = F.gul;
        g.font = "700 " + 34 + "px " + font;
        g.fillText("dropsenvel.no", M, H - M);
        if (!ferdig) {
          g.fillStyle = F.lys; g.font = "600 28px " + font;
          g.textAlign = "right"; g.fillText("Foreløpige resultater", B - M, H - M); g.textAlign = "left";
        }
      }
      return y;
    }
    // Start stort og skaler ned til alt får plass, så bildet blir fylt også med få lag
    var skala = 1.3;
    while (skala > 0.5 && (tegnAlt(skala, false) > H - M - 90 || forBred)) skala -= 0.05;
    tegnAlt(skala, true);
    return c;
  }

  function visResultat() {
    var res = lagResultat();
    var ferdig = res.ferdig;
    var hjelp = res.sluttspill.length
      ? (ferdig ? "Alle finaler er spilt. Velg hvordan du vil dele resultatene." : "Finalene er ikke ferdige ennå. Du kan dele nå, men resultatene merkes som ikke ferdige.")
      : "Alle kamper er spilt. Resultatlisten viser tabellen, uten kampresultatene.";
    return '<section class="avle__resultat" aria-labelledby="resultat-tittel">' +
      '<div class="avle__resultat-hode"><p class="stikktittel">Etter turneringen</p><h3 id="resultat-tittel">Publiser resultatlisten</h3>' +
      '<p class="avle__hjelp">' + hjelp + "</p></div>" +
      '<div class="avle__resultat-knapper">' +
      '<div class="avle__resultat-valg"><h4>Facebook</h4><div class="knapper">' +
      '<button class="knapp knapp--liten" type="button" data-handling="kopier-tekst">Kopier tekst</button>' +
      '<button class="knapp knapp--liten knapp--omriss" type="button" data-handling="last-bilde">Last ned resultatbilde</button></div></div>' +
      '<div class="avle__resultat-valg"><h4>Utskrift</h4><div class="knapper">' +
      '<button class="knapp knapp--liten knapp--omriss" type="button" data-handling="skriv-resultat">Skriv ut eller lagre som PDF</button></div></div>' +
      '<div class="avle__resultat-valg"><h4>Dropsenvel.no</h4><div class="knapper">' +
      '<button class="knapp knapp--liten knapp--omriss" type="button" data-handling="last-fil">Last ned resultatfil</button>' +
      '<a class="knapp knapp--liten knapp--omriss" href="' + epostLenke(res) + '">Send på e-post</a></div>' +
      '<p class="avle__hjelp">Send resultatfila til Claude i chatten, eller send e-posten til dropsenvel@gmail.com. Da legges resultatene ut på nettsiden etter godkjenning.</p></div>' +
      "</div>" +
      '<p class="status" id="resultat-status" role="status" aria-live="polite"></p>' +
      '<label class="sr" for="resultat-tekst">Resultattekst</label><textarea class="avle__resultat-tekst" id="resultat-tekst" rows="10" readonly hidden></textarea>' +
      '<div class="avle__resultat-liste">' + window.DropsenResultat.lagHtml(res, { h: 3 }) + "</div>" +
      "</section>";
  }

  function epostLenke(res) {
    var tekst = window.DropsenResultat.lagTekst(res) + "\n\n--- Resultatfil til dropsenvel.no (ikke endre) ---\n" + JSON.stringify(res);
    return "mailto:dropsenvel@gmail.com?subject=" + encodeURIComponent("Resultater: " + res.navn) + "&body=" + encodeURIComponent(tekst);
  }

  /* ---------- Oppsett ---------- */
  function forslagPuljer(n) {
    if (n <= 5) return 1;
    return Math.max(1, Math.round(n / 4));
  }

  function visOppsett() {
    var utkast = S && S.utkast ? S.utkast : { navn: "", lag: "", puljer: 0, videre: 2, medB: true, tilfeldig: true };
    rot.innerHTML =
      '<form class="skjema avle__oppsett" id="oppsett" novalidate>' +
      '<h2 class="avle__tittel">Ny turnering</h2>' +
      '<div class="felt"><label for="t-navn">Navn på turneringen</label>' +
      '<input id="t-navn" name="navn" type="text" maxlength="80" placeholder="F.eks. Romjulsturnering 2026" value="' + esc(utkast.navn) + '"></div>' +
      '<div class="felt"><label for="t-lag">Lag <span class="valgfri">– ett lagnavn per linje</span></label>' +
      '<textarea id="t-lag" name="lag" rows="8" aria-describedby="t-lag-hjelp t-lag-feil">' + esc(utkast.lag) + '</textarea>' +
      '<p class="avle__hjelp" id="t-lag-hjelp">Bruk gjerne lagnavn i stedet for fulle navn på spillerne.</p>' +
      '<p class="feil" id="t-lag-feil" hidden></p></div>' +
      '<div class="avle__felt-rad">' +
      '<div class="felt"><label for="t-puljer">Antall puljer</label><select id="t-puljer" name="puljer"></select></div>' +
      '<div class="felt"><label for="t-videre">Videre til A-sluttspill fra hver pulje</label><select id="t-videre" name="videre"></select></div>' +
      '</div>' +
      '<label class="avle__valg"><input type="checkbox" id="t-medb"' + (utkast.medB ? " checked" : "") + '> B-sluttspill for lagene som ikke går videre</label>' +
      '<label class="avle__valg"><input type="checkbox" id="t-tilfeldig"' + (utkast.tilfeldig ? " checked" : "") + '> Trekk puljene tilfeldig <span class="valgfri">(ellers fordeles lagene i rekkefølgen over)</span></label>' +
      '<p class="avle__oppsummering" id="t-oppsummering" aria-live="polite"></p>' +
      '<button class="knapp" type="submit">Start turneringen</button>' +
      "</form>";

    var f = document.getElementById("oppsett");
    var feltLag = document.getElementById("t-lag");
    var feltPuljer = document.getElementById("t-puljer");
    var feltVidere = document.getElementById("t-videre");

    function lagListe() {
      var sett = {};
      return feltLag.value.split("\n").map(function (s) { return s.trim(); }).filter(function (s) {
        var k = s.toLowerCase();
        if (!s || sett[k]) return false;
        sett[k] = true;
        return true;
      });
    }
    var egetValgP = !!(utkast.puljer && utkast.egetValgP);
    function oppdater(forsteGang) {
      var n = lagListe().length;
      var maksP = Math.max(1, Math.floor(n / 3));
      var valgtP = forsteGang && utkast.puljer ? utkast.puljer : (egetValgP ? parseInt(feltPuljer.value, 10) : 0) || forslagPuljer(n);
      if (valgtP > maksP) valgtP = Math.min(forslagPuljer(n), maksP);
      var html = "";
      for (var p = 1; p <= maksP; p++) html += '<option value="' + p + '"' + (p === valgtP ? " selected" : "") + ">" + p + "</option>";
      feltPuljer.innerHTML = html;
      var minst = n ? Math.floor(n / valgtP) : 0;
      var maksV = Math.max(1, minst - (valgtP === 1 ? 0 : 1));
      if (valgtP === 1) maksV = Math.max(2, minst);
      var valgtV = forsteGang ? utkast.videre : parseInt(feltVidere.value, 10) || 2;
      if (valgtV > maksV) valgtV = maksV;
      html = "";
      for (var v = 1; v <= maksV; v++) html += '<option value="' + v + '"' + (v === valgtV ? " selected" : "") + ">" + v + "</option>";
      feltVidere.innerHTML = html;

      var oppsum = document.getElementById("t-oppsummering");
      if (n < 3) { oppsum.textContent = "Skriv inn minst 3 lag."; return; }
      var storrelser = [];
      for (var i = 0; i < valgtP; i++) storrelser.push(Math.floor(n / valgtP) + (i < n % valgtP ? 1 : 0));
      var kamper = storrelser.reduce(function (s, x) { return s + x * (x - 1) / 2; }, 0);
      var runder = Math.max.apply(null, storrelser.map(function (x) { return x % 2 ? x : x - 1; }));
      var videre = Math.min(valgtV, Math.min.apply(null, storrelser)) * valgtP;
      oppsum.textContent = n + " lag · " + valgtP + (valgtP === 1 ? " pulje" : " puljer") + " (" + storrelser.join(", ") + " lag) · " +
        kamper + " puljekamper over " + runder + " runder · " + videre + " lag til A-sluttspill.";
      S = S || {};
      S.utkast = { navn: document.getElementById("t-navn").value, lag: feltLag.value, puljer: valgtP, egetValgP: egetValgP, videre: valgtV,
        medB: document.getElementById("t-medb").checked, tilfeldig: document.getElementById("t-tilfeldig").checked };
      lagre();
    }
    function vedEndring(e) { if (e.target === feltPuljer) egetValgP = true; oppdater(false); }
    f.addEventListener("input", vedEndring);
    f.addEventListener("change", vedEndring);
    oppdater(true);

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var navn = lagListe();
      var feil = document.getElementById("t-lag-feil");
      if (navn.length < 3) {
        feil.textContent = "Skriv inn minst 3 lag, ett per linje.";
        feil.hidden = false;
        feltLag.setAttribute("aria-invalid", "true");
        feltLag.focus();
        return;
      }
      var p = parseInt(feltPuljer.value, 10) || 1;
      var lag = navn.map(function (t, i) { return { id: "l" + i, navn: t }; });
      var ids = lag.map(function (l) { return l.id; });
      if (document.getElementById("t-tilfeldig").checked) ids = stokk(ids);
      var puljer = [];
      for (var i = 0; i < p; i++) puljer.push({ navn: p === 1 ? "Tabell" : "Pulje " + bokstav(i), lag: [] });
      ids.forEach(function (id, i) { puljer[i % p].lag.push(id); });
      puljer.forEach(function (pu, i) { pu.kamper = lagKamper(pu.lag, "p" + i); });
      S = {
        v: 1,
        navn: document.getElementById("t-navn").value.trim() || "Petanqueturnering",
        lag: lag, puljer: puljer,
        videre: parseInt(feltVidere.value, 10) || 2,
        medB: document.getElementById("t-medb").checked,
        dato: lokalDato(),
        fase: "puljer", sluttspill: null
      };
      lagre();
      tegn();
      var h = rot.querySelector("h2");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
    });
  }

  /* ---------- Visning ---------- */
  var storskjerm = false;

  function poengFelt(id, verdi, etikett, lesOnly) {
    if (lesOnly) return '<span class="avle__poeng">' + (typeof verdi === "number" ? verdi : "–") + "</span>";
    return '<input class="avle__inn" id="' + id + '" type="number" inputmode="numeric" min="0" max="' + MAKS + '" ' +
      'value="' + (typeof verdi === "number" ? verdi : "") + '" aria-label="' + esc(etikett) + '">';
  }

  function visKamp(k, lesOnly, type) {
    var na = lagNavn(k.a), nb = lagNavn(k.b), ferdig = harRes(k);
    var vinnerA = ferdig && k.pa > k.pb, vinnerB = ferdig && k.pb > k.pa;
    return '<li class="avle__kamp' + (ferdig ? " er-ferdig" : "") + '" data-kamp="' + esc(k.id || k.nokkel) + '" data-type="' + type + '">' +
      '<span class="avle__lag' + (vinnerA ? " er-vinner" : "") + '">' + esc(na) + "</span>" +
      poengFelt("s-" + (k.id || k.nokkel) + "-a", k.pa, "Poeng " + na + " mot " + nb, lesOnly) +
      '<span class="avle__mot" aria-hidden="true">–</span>' +
      poengFelt("s-" + (k.id || k.nokkel) + "-b", k.pb, "Poeng " + nb + " mot " + na, lesOnly) +
      '<span class="avle__lag avle__lag--b' + (vinnerB ? " er-vinner" : "") + '">' + esc(nb) + "</span>" +
      '<p class="feil avle__kampfeil" hidden></p></li>';
  }

  function visPulje(p, pi, lesOnly) {
    var t = tabell(p);
    var html = '<section class="avle__pulje" aria-labelledby="pulje-' + pi + '"><h3 id="pulje-' + pi + '">' + esc(p.navn) + "</h3>" +
      '<div class="avle__tabell-ramme"><table class="avle__tabell"><caption class="sr">Tabell ' + esc(p.navn) + "</caption>" +
      '<thead><tr><th scope="col">#</th><th scope="col" class="avle__venstre">Lag</th><th scope="col"><abbr title="Kamper">K</abbr></th>' +
      '<th scope="col"><abbr title="Seire">S</abbr></th><th scope="col"><abbr title="Tap">T</abbr></th>' +
      '<th scope="col"><abbr title="Poeng for og mot">Poeng</abbr></th><th scope="col"><abbr title="Poengdifferanse">+/–</abbr></th></tr></thead><tbody>';
    t.forEach(function (r, i) {
      var diff = r.for - r.mot;
      var videre = S.fase !== "ferdig" && i < S.videre && t.length > S.videre;
      html += "<tr" + (videre ? ' class="er-videre"' : "") + "><td>" + (i + 1) + '</td><td class="avle__venstre">' + esc(lagNavn(r.id)) +
        (videre ? ' <span class="sr">(videre til A-sluttspill)</span>' : "") + "</td><td>" + r.k + "</td><td><strong>" + r.v + "</strong></td><td>" + r.t +
        "</td><td>" + r.for + "–" + r.mot + "</td><td>" + (diff > 0 ? "+" : "") + diff + "</td></tr>";
    });
    html += "</tbody></table></div>";
    var maksR = p.kamper.reduce(function (m, k) { return Math.max(m, k.r); }, 0);
    for (var r = 1; r <= maksR; r++) {
      var ks = p.kamper.filter(function (k) { return k.r === r; });
      var fri = p.lag.filter(function (id) { return !ks.some(function (k) { return k.a === id || k.b === id; }); });
      html += '<h4 class="avle__runde">Runde ' + r + (fri.length ? ' <span class="avle__fri">· ' + esc(fri.map(lagNavn).join(", ")) + " står over</span>" : "") + "</h4>" +
        '<ul class="avle__kamper">' + ks.map(function (k) { return visKamp(k, lesOnly, "pulje"); }).join("") + "</ul>";
    }
    return html + "</section>";
  }

  function visTre(navn, tittel) {
    var runder = tre(navn);
    if (!runder) return "";
    var finale = runder[runder.length - 1][0];
    var html = '<section class="avle__tre-del" aria-labelledby="tre-' + navn + '"><h3 id="tre-' + navn + '">' + tittel + "</h3>";
    if (finale.vinner !== undefined && finale.vinner !== null) {
      html += '<p class="avle__vinner" role="status">🏆 Vinner: <strong>' + esc(lagNavn(finale.vinner)) + "</strong></p>";
    }
    html += '<div class="avle__tre">';
    runder.forEach(function (kamper) {
      html += '<div class="avle__tre-runde"><h4 class="avle__runde">' + rundeNavn(kamper.length) + '</h4><ul class="avle__kamper">';
      kamper.forEach(function (k) {
        if (k.fri) {
          html += '<li class="avle__kamp avle__kamp--fri"><span class="avle__lag er-vinner">' + esc(lagNavn(k.vinner)) + '</span><span class="avle__fri">videre uten kamp</span></li>';
        } else if (k.a === undefined || k.b === undefined) {
          html += '<li class="avle__kamp avle__kamp--venter"><span class="avle__lag">' + (k.a !== undefined ? esc(lagNavn(k.a)) : "Venter …") +
            '</span><span class="avle__mot" aria-hidden="true">–</span><span class="avle__lag avle__lag--b">' + (k.b !== undefined ? esc(lagNavn(k.b)) : "Venter …") + "</span></li>";
        } else {
          html += visKamp(k, storskjerm, "tre");
        }
      });
      html += "</ul></div>";
    });
    return html + "</div></section>";
  }

  function visTurnering() {
    var iSluttspill = S.fase === "sluttspill", erFerdig = S.fase === "ferdig";
    var alleFerdig = S.puljer.every(puljeFerdig);
    var spilt = S.puljer.reduce(function (s, p) { return s + p.kamper.filter(harRes).length; }, 0);
    var totalt = S.puljer.reduce(function (s, p) { return s + p.kamper.length; }, 0);

    var html = '<div class="avle__topp"><div><p class="stikktittel">' + (iSluttspill ? "Sluttspill" : erFerdig ? "Ferdig · uten sluttspill" : "Puljespill · " + spilt + " av " + totalt + " kamper ferdig") + "</p>" +
      '<h2 class="avle__tittel">' + esc(S.navn) + "</h2></div>" +
      '<div class="avle__verktoy">' +
      '<button class="knapp knapp--liten knapp--omriss" type="button" data-handling="storskjerm">' + (storskjerm ? "Avslutt storskjerm" : "Storskjerm") + "</button>" +
      (storskjerm ? "" : '<button class="knapp knapp--liten knapp--omriss" type="button" data-handling="skriv-ut">Skriv ut</button>' +
        '<button class="knapp knapp--liten knapp--omriss avle__slett" type="button" data-handling="slett">Slett turneringen</button>') +
      "</div></div>";

    if (bekreftSlett && !storskjerm) {
      html += '<div class="avle__bekreft" role="alertdialog" aria-labelledby="bekreft-tekst"><p id="bekreft-tekst"><strong>Slette hele turneringen?</strong> Alle lag og resultater fjernes fra denne enheten. Det kan ikke angres.</p>' +
        '<div class="knapper"><button class="knapp avle__slett-ja" type="button" data-handling="slett-ja">Ja, slett alt</button>' +
        '<button class="knapp knapp--omriss" type="button" data-handling="slett-avbryt">Avbryt</button></div></div>';
    }
    if (!lagringOk) {
      html += '<p class="avle__varsel" role="alert">Nettleseren lar ikke avla lagre. Resultatene forsvinner hvis du lukker eller laster siden på nytt.</p>';
    }

    if (iSluttspill) {
      html += '<div class="avle__sluttspill">' + visTre("A", S.sluttspill.B ? "A-sluttspill" : "Sluttspill") + (S.sluttspill.B ? visTre("B", "B-sluttspill") : "") + "</div>";
      if (!storskjerm) {
        html += visResultat();
        html += '<details class="avle__detaljer"><summary>Resultater fra puljespillet</summary><div class="avle__puljer">' +
          S.puljer.map(function (p, i) { return visPulje(p, i, true); }).join("") + "</div>" +
          '<p><button class="knapp knapp--liten knapp--omriss" type="button" data-handling="tilbake">Tilbake til puljespillet</button> ' +
          '<span class="avle__hjelp">Resultatene i sluttspillet slettes da.</span></p></details>';
      }
    } else if (erFerdig) {
      html += '<div class="avle__puljer">' + S.puljer.map(function (p, i) { return visPulje(p, i, true); }).join("") + "</div>";
      if (!storskjerm) {
        html += visResultat();
        html += '<p class="avle__neste"><button class="knapp knapp--liten knapp--omriss" type="button" data-handling="tilbake">Tilbake til puljespillet</button>' +
          '<span class="avle__hjelp">Gjør det hvis du må rette et resultat eller vil spille sluttspill likevel.</span></p>';
      }
    } else {
      html += '<div class="avle__puljer">' + S.puljer.map(function (p, i) { return visPulje(p, i, storskjerm); }).join("") + "</div>";
      if (!storskjerm) {
        var av = alleFerdig ? "" : " disabled";
        html += '<div class="avle__neste"><div class="knapper"><button class="knapp" type="button" data-handling="sluttspill"' + av + ">Start sluttspillet</button>" +
          '<button class="knapp knapp--omriss" type="button" data-handling="avslutt"' + av + ">Avslutt uten sluttspill</button></div>" +
          '<p class="avle__hjelp">' + (alleFerdig ? "Alle puljekamper er ferdige. Start sluttspillet, eller avslutt og bruk tabellen som resultat." : "Blir aktiv når alle puljekamper har resultat.") + "</p></div>";
      }
    }
    rot.innerHTML = html;
  }

  function tegn() {
    document.body.classList.toggle("storskjerm", storskjerm && !!S && !!S.fase);
    if (!S || !S.fase) visOppsett();
    else visTurnering();
  }

  function tegnOgBehold() {
    var aktiv = document.activeElement && document.activeElement.id;
    tegn();
    if (aktiv) {
      var el = document.getElementById(aktiv);
      if (el) el.focus();
    }
  }

  /* ---------- Hendelser ---------- */
  function finnKamp(id, type) {
    if (type === "pulje") {
      for (var i = 0; i < S.puljer.length; i++)
        for (var j = 0; j < S.puljer[i].kamper.length; j++)
          if (S.puljer[i].kamper[j].id === id) return S.puljer[i].kamper[j];
    }
    return null;
  }

  rot.addEventListener("change", function (e) {
    var inn = e.target.closest(".avle__inn");
    if (!inn || !S || !S.fase) return;
    var li = inn.closest(".avle__kamp");
    var id = li.getAttribute("data-kamp"), type = li.getAttribute("data-type");
    var felt = li.querySelectorAll(".avle__inn");
    var ra = felt[0].value.trim(), rb = felt[1].value.trim();
    var feil = li.querySelector(".avle__kampfeil");
    var pa = ra === "" ? null : Number(ra), pb = rb === "" ? null : Number(rb);
    var melding = "";
    if ((pa !== null && (!Number.isInteger(pa) || pa < 0 || pa > MAKS)) || (pb !== null && (!Number.isInteger(pb) || pb < 0 || pb > MAKS))) melding = "Poeng må være et helt tall fra 0 til 13.";
    else if (pa !== null && pb !== null && pa === pb) melding = "En kamp kan ikke ende uavgjort.";
    if (melding) {
      feil.textContent = melding; feil.hidden = false;
      inn.setAttribute("aria-invalid", "true");
      return;
    }
    feil.hidden = true;
    felt[0].removeAttribute("aria-invalid"); felt[1].removeAttribute("aria-invalid");
    var komplett = pa !== null && pb !== null;

    var hadde;
    if (type === "pulje") {
      var k = finnKamp(id, type);
      if (!k) return;
      hadde = harRes(k);
      if (komplett) { k.pa = pa; k.pb = pb; } else { delete k.pa; delete k.pb; }
    } else {
      var deler = id.split("-");
      var runder = tre(deler[0]);
      var tk = runder[Number(deler[1])][Number(deler[2])];
      hadde = harRes(tk);
      if (komplett) S.sluttspill.res[id] = { a: tk.a, b: tk.b, pa: pa, pb: pb };
      else delete S.sluttspill.res[id];
    }
    lagre();
    // Tegn på nytt bare når et resultat er lagt inn eller fjernet, så et halvt utfylt felt ikke viskes ut
    if (komplett || hadde) setTimeout(tegnOgBehold, 0);
  });

  rot.addEventListener("click", function (e) {
    var knapp = e.target.closest("[data-handling]");
    if (!knapp) return;
    var h = knapp.getAttribute("data-handling");
    if (h === "storskjerm") {
      storskjerm = !storskjerm;
      try {
        if (storskjerm && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
        else if (!storskjerm && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      } catch (err) { /* fullskjerm er bare et tillegg */ }
      tegn();
      var ny = rot.querySelector('[data-handling="storskjerm"]');
      if (ny) ny.focus();
    } else if (h === "skriv-ut") {
      window.print();
    } else if (h === "slett") {
      bekreftSlett = true; tegn();
      var ja = rot.querySelector('[data-handling="slett-avbryt"]');
      if (ja) ja.focus();
    } else if (h === "slett-avbryt") {
      bekreftSlett = false; tegn();
      var s = rot.querySelector('[data-handling="slett"]');
      if (s) s.focus();
    } else if (h === "slett-ja") {
      bekreftSlett = false; storskjerm = false; S = null; lagre(); tegn();
      var status = document.getElementById("avle-status");
      if (status) status.textContent = "Turneringen er slettet fra denne enheten.";
      var navn = document.getElementById("t-navn");
      if (navn) navn.focus();
    } else if (h === "sluttspill") {
      startSluttspill(); tegn();
      var t = rot.querySelector("h2");
      if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
    } else if (h === "kopier-tekst") {
      kopierTekst(window.DropsenResultat.lagTekst(lagResultat()));
    } else if (h === "last-bilde") {
      var r1 = lagResultat();
      lagBilde(r1, r1.ferdig).toBlob(function (blob) {
        if (blob) { lastNed(blob, filnavn(r1, "png")); meld("Resultatbildet er lastet ned. Last det opp på Facebook."); }
      }, "image/png");
    } else if (h === "last-fil") {
      var r2 = lagResultat();
      lastNed(new Blob([JSON.stringify(r2, null, 2)], { type: "application/json" }), filnavn(r2, "json"));
      meld("Resultatfila er lastet ned. Send den til Claude eller på e-post til dropsenvel@gmail.com.");
    } else if (h === "skriv-resultat") {
      document.body.classList.add("skriv-resultat");
      var d = rot.querySelector(".avle__resultat-liste details");
      if (d) d.open = true;
      window.print();
      setTimeout(function () { document.body.classList.remove("skriv-resultat"); }, 500);
    } else if (h === "avslutt") {
      S.fase = "ferdig"; S.sluttspill = null; lagre(); tegn();
      var t2 = rot.querySelector("h2");
      if (t2) { t2.setAttribute("tabindex", "-1"); t2.focus(); }
    } else if (h === "tilbake") {
      S.fase = "puljer"; S.sluttspill = null; lagre(); tegn();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && storskjerm) { storskjerm = false; tegn(); }
  });
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement && storskjerm) { storskjerm = false; tegn(); }
  });
  // Hold flere faner i takt
  window.addEventListener("storage", function (e) {
    if (e.key === NOKKEL) { S = les(); tegn(); }
  });

  tegn();
})();
