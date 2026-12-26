"use strict";
/* hub.js — randează cardurile de clasă din data/classes.json,
   cu bara de progres per clasă (prin progress.js), acțiunea
   „Continuă" / „Începe", cardul cu ultima activitate și widgetul
   global de progres. Tolerează un link lipsă (sare cardul, loghează). */
(function () {
  function T(k,v){return window.I18N?I18N.t(k,v):null;}
  function S(k,v,d){var x=T(k,v);return x!=null&&x!==k?x:d;}
  function titluEn(c){return (window.I18N&&I18N.lang()==="en"&&c.titlu_en)?c.titlu_en:c.titlu;}
  function descrEn(c){return (window.I18N&&I18N.lang()==="en"&&c.descriere_en)?c.descriere_en:c.descriere;}
  /* Pe EN, linkurile spre directoare cu geamăn index-en.html (Logică și
     Informatică) duc la geamăn; Algebră/Analiză n-au geamăn și rămân cum sunt. */
  function enLink(u){
    if (!u || !(window.I18N&&I18N.lang()==="en")) return u;
    if (/\/$/.test(u) && /^classes\/(logica|informatica)\//.test(u)) return u + "index-en.html";
    return u;
  }
  /* Link intern sigur: doar căi relative din site, fără "..", fără scheme. */
  function linkSigur(u){
    if (!u || typeof u !== "string") return null;
    if (!/^(classes|pages)\/[A-Za-z0-9._\-\/]+\/?$/.test(u)) return null;
    if (u.indexOf("..") >= 0) return null;
    return u;
  }
  function actT(s){return window.I18N?I18N.actTitle(s):s;}
  var CULOARE_IMPLICITA = "#64748b";

  function culoareValida(valoare) {
    if (typeof valoare !== "string" || !valoare) return false;
    if (window.CSS && CSS.supports && CSS.supports("color", valoare)) return true;
    return /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(valoare);
  }

  function procent(valoare) {
    var n = Math.round((Number(valoare) || 0) * 100);
    return Math.max(0, Math.min(100, n));
  }

  function numarQuizuriCompletate(inreg) {
    var total = 0;
    Object.keys(inreg.quizuri || {}).forEach(function (k) {
      if (Number(inreg.quizuri[k]) >= 1) total += 1;
    });
    return total;
  }

  function numarLaburiCompletate(inreg) {
    var total = 0;
    Object.keys(inreg.laburi || {}).forEach(function (k) {
      if (Number(inreg.laburi[k]) >= 1) total += 1;
    });
    return total;
  }

  function creeazaCard(clasa) {
    var progres = window.Progres ? window.Progres.getProgress(clasa.id) : { progres: 0 };
    var pct = procent(progres.progres);
    var actiune = pct > 0 ? S("h.continua",null,"Continuă") : S("h.incepe",null,"Începe");
    var meta = clasa.tip === "curs" && clasa.nrSaptamani
      ? S("h.curs",{n:clasa.nrSaptamani},"Curs · " + clasa.nrSaptamani + " săptămâni")
      : S("h.practica",null,"Practică");
    if (clasa.laburi && clasa.laburi.length) meta += S("h.laburi",{n:clasa.laburi.length}," · " + clasa.laburi.length + " laboratoare");

    var card = document.createElement("a");
    card.className = "hub-card-clasa";
    card.href = enLink(clasa.link);
    card.style.setProperty("--accent", clasa.culoare);
    card.innerHTML =
      '<span class="hub-card-icon" aria-hidden="true">' + clasa.icon + "</span>" +
      '<span class="hub-card-titlu">' + titluEn(clasa) + "</span>" +
      '<span class="hub-card-descriere">' + descrEn(clasa) + "</span>" +
      '<span class="hub-card-meta">' + meta + "</span>" +
      '<span class="hub-bara-progres" role="progressbar" aria-label="Progres ' + titluEn(clasa) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '">' +
      '<span class="hub-bara-progres-umplere" style="transform:scaleX(' + (pct/100) + ')"></span></span>' +
      '<span class="hub-card-progres-text">' + (pct ? S("h.completat",{p:pct},pct + "% completat") : (document.documentElement.lang==="en" ? "Not started yet" : "Neînceput")) + "</span>" +
      '<span class="hub-card-actiune">' + actiune + " →</span>";
    return card;
  }

  function randeazaClase(clase) {
    var container = document.getElementById("clase");
    if (!container) return;
    container.innerHTML = "";
    var valide = 0;
    clase.forEach(function (clasa) {
      if (!clasa.link || typeof clasa.link !== "string" || clasa.link.indexOf("/") === 0 || !/\/$/.test(clasa.link)) {
        console.error("hub: link lipsă sau invalid pentru clasa", clasa.id, "— cardul este omis.");
        return;
      }
      if (!culoareValida(clasa.culoare)) {
        console.error("hub: culoare invalidă pentru clasa", clasa.id, "— se folosește cea implicită.");
        clasa.culoare = CULOARE_IMPLICITA;
      }
      container.appendChild(creeazaCard(clasa));
      valide += 1;
    });
    if (!valide) {
      container.innerHTML = '<p class="hub-muted">' + S("h.nicioClasa",null,"Nicio clasă disponibilă momentan.") + '</p>';
    }
    actualizeazaWidgetGlobal(clase);
  }

  function actualizeazaWidgetGlobal(clase) {
    if (!window.Progres) return;
    var global = window.Progres.getGlobalProgress();
    var totalProgres = 0;
    var quizuri = 0;
    var laburi = 0;
    clase.forEach(function (clasa) {
      var inreg = window.Progres.getProgress(clasa.id);
      totalProgres += Number(inreg.progres) || 0;
      quizuri += numarQuizuriCompletate(inreg);
      laburi += numarLaburiCompletate(inreg);
    });
    var pctTotal = clase.length ? procent(totalProgres / clase.length) : 0;
    var elTotal = document.getElementById("progres-total");
    if (elTotal) elTotal.textContent = S("h.progresTotal",{p:pctTotal},"Progres total: " + pctTotal + "%");
    var bara = document.getElementById("bara-progres-total");
    if (bara) {
      bara.setAttribute("aria-valuenow", String(pctTotal));
      var umplere = bara.querySelector(".hub-bara-progres-umplere");
      if (umplere) umplere.style.transform = "scaleX(" + (pctTotal/100) + ")";
    }
    var elQ = document.getElementById("widget-quizuri");
    if (elQ) elQ.textContent = String(quizuri);
    var elL = document.getElementById("widget-laburi");
    if (elL) elL.textContent = String(laburi);
    var elS = document.getElementById("widget-streak");
    if (elS) elS.textContent = String(global.streak.zile || 0);
  }

  function randeazaUltimaActivitate(clase) {
    var container = document.getElementById("ultima-activitate");
    if (!container || !window.Progres) return;
    var act = window.Progres.ultimaActivitate();
    if (!act) return;
    var clasa = null;
    clase.forEach(function (c) { if (c.id === act.clasa) clasa = c; });
    var titlu = actT(act.titlu || (clasa ? titluEn(clasa) : act.clasa));
    var detalii = [];
    if (act.saptamana) detalii.push(actT(act.saptamana));
    if (act.tip) detalii.push(actT(act.tip));
    var link = linkSigur(enLink(act.link || (clasa ? clasa.link : null)));
    var card = document.createElement("div");
    card.className = "hub-card-continuare";
    /* Titlul/detaliile vin din localStorage (pot veni dintr-un import) — se
       pun cu textContent, niciodată cu innerHTML. */
    var pTitlu = document.createElement("p");
    pTitlu.className = "hub-card-continuare-titlu";
    pTitlu.textContent = titlu;
    card.appendChild(pTitlu);
    if (detalii.length) {
      var pDet = document.createElement("p");
      pDet.className = "hub-muted";
      pDet.textContent = detalii.join(" · ");
      card.appendChild(pDet);
    }
    if (link) {
      var pLink = document.createElement("p");
      var a = document.createElement("a");
      a.className = "hub-buton";
      a.href = link;
      a.textContent = S("h.continuaBtn",null,"Continuă →");
      pLink.appendChild(a);
      card.appendChild(pLink);
    }
    container.innerHTML = "";
    container.appendChild(card);
  }

  function init() {
    fetch("data/classes.json")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (date) {
        var clase = (date && date.clase) || [];
        if (!Array.isArray(clase) || !clase.length) {
          console.error("hub: data/classes.json nu conține clase.");
          return;
        }
        randeazaClase(clase);
        randeazaUltimaActivitate(clase);
        window.addEventListener("progres:schimbat", function () {
          randeazaClase(clase);
          randeazaUltimaActivitate(clase);
        });
      })
      .catch(function (err) {
        console.error("hub: nu s-a putut încărca data/classes.json", err);
        var container = document.getElementById("clase");
        if (container) container.innerHTML = '<p class="hub-muted">' + S("h.eroareClase",null,"Nu s-au putut încărca clasele. Verifică conexiunea și reîncarcă pagina.") + '</p>';
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
