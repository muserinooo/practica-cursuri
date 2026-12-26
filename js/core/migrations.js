"use strict";
/* migrations.js — transformări numerotate între versiuni de schemă.
   migrate() le aplică în ordine, de la versiunea stocată la cea curentă.
   v1 este schema de bază; fiecare versiune nouă adaugă o intrare aici. */
(function () {
  var VERSIUNE_CURENTA = 1;

  var MIGRARI = [
    {
      version: 1,
      descriere: "Schema de bază: progres global + per clasă, cu streak.",
      aplica: function (date) {
        if (!date || typeof date !== "object") return null;
        if (!date.clase) date.clase = {};
        ["logica", "algebra", "analiza", "informatica"].forEach(function (id) {
          if (!date.clase[id]) date.clase[id] = { progres: 0, ultima: null, quizuri: {} };
        });
        if (!date.streak) date.streak = { zile: 0, ultimaZi: null };
        date.version = 1;
        return date;
      }
    }
  ];

  function migrate() {
    if (!window.Progres) return false;
    /* Rescue o singură dată: un build vechi a scris clasa Informatică sub
       cheia "undefined" (CHEI nu avea atunci intrarea informatica); se mută
       conținutul sub cheia corectă și se șterge cheia greșită. */
    try{
      var vechi=localStorage.getItem("undefined");
      if(vechi && !localStorage.getItem(window.Progres.CHEI.informatica)) localStorage.setItem(window.Progres.CHEI.informatica,vechi);
      localStorage.removeItem("undefined");
    }catch(e){}
    var cheieGlobal = window.Progres.CHEI.global;
    var global = window.Progres.citesteCheie(cheieGlobal);
    if (!global) return true; /* nimic de migrat încă */
    var versiuneStocata = (global && typeof global.version === "number") ? global.version : 0;
    var schimbat = false;
    MIGRARI.forEach(function (m) {
      if (m.version > versiuneStocata && m.version <= VERSIUNE_CURENTA) {
        global = m.aplica(global);
        schimbat = true;
      }
    });
    if (schimbat && global) window.Progres.scrieCheie(cheieGlobal, global);
    return true;
  }

  window.Migrari = {
    VERSIUNE_CURENTA: VERSIUNE_CURENTA,
    MIGRARI: MIGRARI,
    migrate: migrate
  };

  /* Rulează automat la încărcare (scripturile se încarcă cu defer,
     deci progress.js este deja definit). */
  try { migrate(); } catch (e) { /* migrarea nu trebuie să blocheze pagina */ }
})();
