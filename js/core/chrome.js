/* Header/footer comun — încarcă partials/header.html și partials/footer.html
   (cu fallback la un antet minimal inline dacă fetch-ul eșuează, de ex. pe file://).
   Citește data-clasa din <body> ca să marcheze clasa activă.
   Linkul „Toate clasele" e mereu primul item din navigație. */
(function(){
  "use strict";
  function prefix(){
    var parts=location.pathname.split("/").filter(Boolean);
    if(parts.length&&/\.html?$/.test(parts[parts.length-1]))parts.pop();
    /* Primul segment e rădăcina site-ului (numele repo-ului pe GitHub Pages),
       deci spre rădăcină urcăm cu un nivel mai puțin decât numărul segmentelor.
       Înainte era parts.length și toate fetch-urile de partials dădeau 404. */
    return parts.length>1?"../".repeat(parts.length-1):"./";
  }
  function rescrieHref(html,r){
    return html.replace(/href="([^"#][^"]*)"/g,function(m,u){
      if(/^(https?:|mailto:|tel:|\/)/.test(u))return m;
      return 'href="'+r+u+'"';
    });
  }
  function antet(r,clasa){
    return '<header class="chrome-header"><div class="chrome-container">'
      +'<a class="chrome-sigla" href="'+r+'index.html">Practică interactivă</a>'
      +'<nav class="chrome-nav" aria-label="Navigație principală">'
      +'<a href="'+r+'index.html">Toate clasele</a>'
      +'<a href="'+r+'classes/logica/" data-clasa="logica">Proiectare Logică</a>'
      +'<a href="'+r+'classes/logica/resurse/" data-clasa="logica">Resurse</a>'
      +'<a href="'+r+'classes/logica/glosar/" data-clasa="logica">Glosar</a>'
      +'<a href="'+r+'pages/progres/">Progres</a>'
      +'</nav>'
      +(clasa?'<span class="chrome-clasa-activa">Clasa: '+clasa+'</span>':"")
      +'</div></header>';
  }
  function subsol(r){
    return '<footer class="chrome-foot"><div class="chrome-container">'
      +'<p>Site de practică — exerciții, quizuri și laboratoare. Conținut original de exercițiu; materialele de curs rămân în arhiva cursului, nu pe site.</p>'
      +'<p><a href="'+r+'index.html">Toate clasele</a> · <a href="'+r+'pages/progres/">Progres</a></p>'
      +'</div></footer>';
  }
  function normalizata(p){ return (p||"").replace(/\/index\.html$/, "").replace(/\/$/, "") || "/"; }
  /* Scor de potrivire între un link din navigație și pagina curentă:
     2 = pagina însăși, 1 = secțiunea ei, 0 = altceva. Doar cel mai bun
     scor primește .activ, ca să nu fie toate cele trei linkuri Logică active. */
  function scorActiv(href){
    try{
      var tinta = normalizata(new URL(href, location.href).pathname);
      var aici = normalizata(location.pathname);
      if(tinta === aici) return 2;
      if(aici.indexOf(tinta + "/") === 0) return 1;
      return 0;
    }catch(e){ return 0; }
  }
  function marcheaza(container,clasa){
    /* Fără clasă (hub, progres): marchează cel mai bun link din navigație
       (ex. „Toate clasele" pe hub). Cu clasă: doar linkurile clasei respective.
       La egalitate de scor câștigă ținta mai specifică (href mai lung). */
    var celMaiBun = null, celMaiBunScor = 0, celMaiBunLung = 0;
    var candidati = clasa ? container.querySelectorAll("a[data-clasa]") : container.querySelectorAll(".chrome-nav a");
    candidati.forEach(function(a){
      if(clasa && a.getAttribute("data-clasa")!==clasa)return;
      var href = a.getAttribute("href")||"";
      var scor = scorActiv(href);
      var lung = 0;
      try{ lung = normalizata(new URL(href, location.href).pathname).length; }catch(e){}
      if(scor > celMaiBunScor || (scor === celMaiBunScor && scor > 0 && lung > celMaiBunLung)){ celMaiBunScor = scor; celMaiBunLung = lung; celMaiBun = a; }
    });
    if(celMaiBun)celMaiBun.classList.add("activ");
    if(!clasa)return;
    var et=container.querySelector(".chrome-clasa-activa");
    if(et)et.textContent="Clasa: "+clasa;
  }
  function incarcaChrome(){
    var r=prefix();
    var clasa=(document.body&&document.body.getAttribute("data-clasa"))||"";
    var h=document.getElementById("header");
    if(h){
      fetch(r+"partials/header.html").then(function(resp){if(!resp.ok)throw new Error("HTTP "+resp.status);return resp.text();})
        .then(function(txt){h.innerHTML=rescrieHref(txt,r);marcheaza(h,clasa);})
        .catch(function(){h.innerHTML=antet(r,clasa);marcheaza(h,clasa);});
    }
    var f=document.getElementById("footer");
    if(f){
      fetch(r+"partials/footer.html").then(function(resp){if(!resp.ok)throw new Error("HTTP "+resp.status);return resp.text();})
        .then(function(txt){f.innerHTML=rescrieHref(txt,r);})
        .catch(function(){f.innerHTML=subsol(r);});
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",incarcaChrome);
  else incarcaChrome();
})();
