/* Dropsen Vel – mobilmeny og kontaktskjema. Siden fungerer også uten JS. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---------- Mobilmeny ---------- */
  var knapp = document.querySelector(".meny-knapp");
  var meny = document.getElementById("hovedmeny");

  function settMeny(apen) {
    knapp.setAttribute("aria-expanded", String(apen));
    meny.classList.toggle("er-apen", apen);
  }

  if (knapp && meny) {
    knapp.addEventListener("click", function () {
      settMeny(knapp.getAttribute("aria-expanded") !== "true");
    });
    meny.addEventListener("click", function (e) {
      if (e.target.closest("a")) settMeny(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && knapp.getAttribute("aria-expanded") === "true") {
        settMeny(false);
        knapp.focus();
      }
    });
  }

  /* ---------- Kontaktskjema ----------
     Validerer feltene og åpner e-postprogrammet med ferdig utfylt melding.
     Bytt til en skjematjeneste (f.eks. Netlify Forms / Formspree) senere
     hvis dere vil motta henvendelser uten at brukeren må sende e-post selv. */
  /* ---------- Skriv ut-knapp (Eventyrskogen) ----------
     Knappen er skjult uten JS, siden utskrift krever script. */
  document.querySelectorAll("[data-skriv-ut]").forEach(function (b) {
    b.hidden = false;
    b.addEventListener("click", function () { window.print(); });
  });

  var skjema = document.getElementById("kontaktskjema");
  if (!skjema) return;

  var MOTTAKER = "dropsenvel@gmail.com";
  var status = document.getElementById("skjema-status");

  var regler = {
    navn: function (v) { return v.trim() ? "" : "Skriv inn navnet ditt."; },
    epost: function (v) {
      if (!v.trim()) return "Skriv inn e-postadressen din.";
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "" : "E-postadressen ser ikke riktig ut. Eksempel: navn@eksempel.no";
    }
  };

  function sjekk(felt) {
    var melding = regler[felt.name](felt.value);
    var feil = document.getElementById(felt.id + "-feil");
    felt.setAttribute("aria-invalid", melding ? "true" : "false");
    if (melding) {
      felt.setAttribute("aria-describedby", feil.id);
      feil.textContent = melding;
      feil.hidden = false;
    } else {
      felt.removeAttribute("aria-describedby");
      feil.hidden = true;
    }
    return !melding;
  }

  Object.keys(regler).forEach(function (navn) {
    var felt = skjema.elements[navn];
    felt.addEventListener("blur", function () { if (felt.value) sjekk(felt); });
    felt.addEventListener("input", function () { if (felt.getAttribute("aria-invalid") === "true") sjekk(felt); });
  });

  skjema.addEventListener("submit", function (e) {
    e.preventDefault();
    var ugyldige = Object.keys(regler)
      .map(function (n) { return skjema.elements[n]; })
      .filter(function (f) { return !sjekk(f); });

    if (ugyldige.length) {
      status.textContent = "Sjekk feltene som er markert.";
      ugyldige[0].focus();
      return;
    }

    var d = skjema.elements;
    var emne = "Dropsen Vel: " + d.tema.value;
    var tekst = "Navn: " + d.navn.value.trim() +
      "\nE-post: " + d.epost.value.trim() +
      "\nGjelder: " + d.tema.value +
      (d.melding.value.trim() ? "\n\n" + d.melding.value.trim() : "");

    window.location.href = "mailto:" + MOTTAKER +
      "?subject=" + encodeURIComponent(emne) +
      "&body=" + encodeURIComponent(tekst);

    status.textContent = "E-postprogrammet ditt åpnes med meldingen ferdig utfylt. Trykk «Send» der, så hører du fra oss. Åpnet det seg ikke? Send til " + MOTTAKER + ".";
  });
})();
