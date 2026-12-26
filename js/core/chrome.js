/* Header/footer comun — încarcă partials/header.html și partials/footer.html
   (cu fallback la un antet minimal inline dacă fetch-ul eșuează, de ex. pe file://).
   Citește data-clasa din <body> ca să marcheze clasa activă.
   Linkul „Toate clasele" e mereu primul item din navigație. */
(function(){
  "use strict";
  function prefix(){
    var parts=location.pathname.split("/").filter(Boolean);
    if(parts.length&&/\.html?$/.test(parts[parts.length-1]))parts.pop();
    return parts.length?"../".repeat(parts.length):"./";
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
      +'<a href="'+r+'classes/logica/"'+(clasa==="logica"?' class="activ"':"")+'>Proiectare Logică</a>'
      +'<a href="'+r+'classes/logica/resurse/">Resurse</a>'
      +'<a href="'+r+'classes/logica/glosar/">Glosar</a>'
      +'<a href="'+r+'pages/progres/">Progres</a>'
      +'</nav>'
      +(clasa?'<span class="chrome-clasa-activa">Clasa: '+clasa+'</span>':"")
      +'</div></header>';
  }
  function subsol(r){
      +'<p>Site de practică — exerciții, quizuri și laboratoare. Conținut original de exercițiu; materialele de curs rămân în arhiva cursului, nu pe site.</p>'
      +'<p><a href="'+r+'index.html">Toate clasele</a> · <a href="'+r+'pages/progres/">Progres</a></p>'
      +'</div></footer>';
  }
  function marcheaza(container,clasa){
    if(!clasa)return;
    container.querySelectorAll("a[data-clasa]").forEach(function(a){
      if(a.getAttribute("data-clasa")===clasa)a.classList.add("activ");
    });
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
        .catch(function(){h.innerHTML=antet(r,clasa);});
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
