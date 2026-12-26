"use strict";
/* prefs.js — preferințe utilizator: temă (light/dark/auto) și limbă.
   Stocate în st:global:prefs:v1, prin API-ul progress.js
   (acest fișier nu atinge localStorage direct). */
(function () {
  var CHEIE_PREFS = "st:global:prefs:v1";
  var IMPLICIT = { tema: "auto", limba: "ro" };

  function citeste() {
    if (!window.Progres) return Object.assign({}, IMPLICIT);
    var stocate = window.Progres.citesteCheie(CHEIE_PREFS);
    if (!stocate || typeof stocate !== "object") return Object.assign({}, IMPLICIT);
    return Object.assign({}, IMPLICIT, stocate);
  }

  function scrie(prefs) {
    if (!window.Progres) return false;
    return window.Progres.scrieCheie(CHEIE_PREFS, prefs);
  }

  function getPrefs() {
    return citeste();
  }

  function setPref(cheie, valoare) {
    var prefs = citeste();
    prefs[cheie] = valoare;
    scrie(prefs);
    return prefs;
  }

  function rezolvaTema(tema) {
    if (tema === "light" || tema === "dark") return tema;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
    return "light";
  }

  function aplicaTema() {
    var prefs = citeste();
    document.documentElement.setAttribute("data-theme", rezolvaTema(prefs.tema));
  }

  function getTema() {
    return citeste().tema;
  }

  function setTema(tema) {
    if (["light", "dark", "auto"].indexOf(tema) === -1) return false;
    setPref("tema", tema);
    aplicaTema();
    return true;
  }

  function getLimba() {
    return citeste().limba;
  }

  function setLimba(limba) {
    if (["ro", "en"].indexOf(limba) === -1) return false;
    setPref("limba", limba);
    return true;
  }

  window.Prefs = {
    getPrefs: getPrefs,
    setPref: setPref,
    getTema: getTema,
    setTema: setTema,
    aplicaTema: aplicaTema,
    getLimba: getLimba,
    setLimba: setLimba
  };

  aplicaTema();
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      if (citeste().tema === "auto") aplicaTema();
    });
  }
})();
