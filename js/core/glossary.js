"use strict";
/* glossary.js — ajutor mic pentru glosar: un click pe un termen
   [data-termen] arată definiția din harta de glosar a paginii.
   Harta poate veni dintr-un <script type="application/json" id="glosar">
   încorporat în pagină sau poate fi dată prin Glosar.init(harta). */
(function () {
  var harta = {};
  var popup = null;

  function inchidePopup() {
    if (popup) {
      popup.remove();
      popup = null;
    }
  }

  function arataDefinitie(termen, ancora) {
    var definitie = harta[termen];
    if (!definitie) return;
    inchidePopup();
    popup = document.createElement("div");
    popup.className = "hub-glosar-popup";
    popup.setAttribute("role", "dialog");
    popup.innerHTML =
      '<p class="hub-glosar-termen">' + termen + "</p>" +
      '<p class="hub-glosar-definitie">' + definitie + "</p>" +
      '<button type="button" class="hub-glosar-inchide" aria-label="'+(window.I18N?I18N.t("g.inchide"):"Închide definiția")+'">×</button>';
    popup.querySelector(".hub-glosar-inchide").addEventListener("click", inchidePopup);
    document.body.appendChild(popup);
    var rect = ancora.getBoundingClientRect();
    var sus = rect.bottom + window.scrollY + 6;
    var stanga = Math.max(8, Math.min(rect.left + window.scrollX, window.innerWidth - popup.offsetWidth - 8));
    popup.style.top = sus + "px";
    popup.style.left = stanga + "px";
  }

  function init(hartaNoua) {
    if (hartaNoua && typeof hartaNoua === "object") {
      Object.keys(hartaNoua).forEach(function (k) { harta[k] = hartaNoua[k]; });
    }
    document.addEventListener("click", function (e) {
      var tinta = e.target.closest ? e.target.closest("[data-termen]") : null;
      if (tinta) {
        e.preventDefault();
        arataDefinitie(tinta.getAttribute("data-termen"), tinta);
        return;
      }
      if (popup && !e.target.closest(".hub-glosar-popup")) inchidePopup();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") inchidePopup();
    });
  }

  window.Glosar = { init: init };

  /* Auto-init: citește harta din <script type="application/json" id="glosar">, dacă există. */
  function autoInit() {
    var el = document.getElementById("glosar");
    if (el) {
      try {
        init(JSON.parse(el.textContent));
      } catch (e) {
        console.error("glosar: JSON invalid în #glosar", e);
        init({});
      }
    } else {
      init({});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit);
  } else {
    autoInit();
  }
})();
