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
  /* Pe paginile EN, linkurile spre directoare cu geamăn EN duc la index-en.html;
     paginile fără geamăn (Algebră, Analiză) nu sunt atinse. */
  function enHref(u){
    if (document.documentElement.lang!=="en") return u;
    if (/index\.html$/.test(u)) return u.replace(/index\.html$/,"index-en.html");
    return u.replace(/\/$/,"/index-en.html");
  }
  function rescrieHref(html,r){
    return html.replace(/href="([^"#][^"]*)"/g,function(m,u){
      if(/^(https?:|mailto:|tel:|\/)/.test(u))return m;
      return 'href="'+r+enHref(u)+'"';
    });
  }
  function T(k,v){ try{ return (window.I18N?I18N.t(k,v):null)||null; }catch(e){ return null; } }
  function antet(r,clasa){
    var brand=T("chrome.brand")||"Practică interactivă",
        toate=T("chrome.toate")||"Toate clasele",
        logica=T("chrome.logica")||"Proiectare Logică",
        resurse=T("chrome.resurse")||"Resurse",
        glosar=T("chrome.glosar")||"Glosar",
        progres=T("chrome.progres")||"Progres",
        limba=T("chrome.limba")||"Limbă / Language",
        nav=T("chrome.nav")||"Navigație principală",
        lang=(window.I18N?I18N.lang():"ro");
    return '<header class="chrome-header"><div class="chrome-container">'
      +'<a class="chrome-sigla" href="'+r+enHref('index.html')+'">'+brand+'</a>'
      +'<nav class="chrome-nav" aria-label="'+nav+'">'
      +'<a href="'+r+enHref('index.html')+'">'+toate+'</a>'
      +'<a href="'+r+enHref('classes/logica/')+'" data-clasa="logica">'+logica+'</a>'
      +'<a href="'+r+enHref('classes/logica/resurse/')+'" data-clasa="logica">'+resurse+'</a>'
      +'<a href="'+r+enHref('classes/logica/glosar/')+'" data-clasa="logica">'+glosar+'</a>'
      +'<a href="'+r+enHref('pages/progres/')+'">'+progres+'</a>'
      +'</nav>'
      +'<div class="lang-toggle" role="group" aria-label="'+limba+'">'
      +'<button type="button" data-lang="ro" aria-pressed="'+(lang==="ro")+'">RO</button>'
      +'<button type="button" data-lang="en" aria-pressed="'+(lang==="en")+'">EN</button>'
      +'</div>'
      +(clasa?'<span class="chrome-clasa-activa">Clasa: '+clasa+'</span>':"")
      +'</div></header>';
  }
  function subsol(r){
    var f1=T("chrome.footer1")||"Site de practică — exerciții, quizuri și laboratoare. Conținut original de exercițiu; materialele de curs rămân în arhiva cursului, nu pe site.",
        toate=T("chrome.toate")||"Toate clasele",
        progres=T("chrome.progres")||"Progres";
    return '<footer class="chrome-foot"><div class="chrome-container">'
      +'<p>'+f1+'</p>'
      +'<p><a href="'+r+enHref('index.html')+'">'+toate+'</a> · <a href="'+r+enHref('pages/progres/')+'">'+progres+'</a></p>'
      +'</div></footer>';
  }
  function normalizata(p){ return (p||"").replace(/\/index(-en)?\.html$/, "").replace(/\/$/, "") || "/"; }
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
    var nav=container.querySelector(".chrome-nav");
    if(celMaiBun&&nav) nav.scrollLeft=celMaiBun.offsetLeft-nav.offsetLeft-16;
    if(!clasa)return;
    var et=container.querySelector(".chrome-clasa-activa");
    if(et){
      var nume=T("chrome.clasa."+clasa)||clasa;
      var s=T("chrome.clasa",{x:nume});
      et.textContent=s?s.replace("{x}",nume):("Clasa: "+clasa);
    }
  }
  /* Leagă comutatorul RO/EN din antet de I18N. */
  function leagaLimba(container){
    if(!window.I18N)return;
    container.querySelectorAll(".lang-toggle [data-lang]").forEach(function(b){
      b.addEventListener("click",function(){ I18N.setLang(b.getAttribute("data-lang")); });
    });
    I18N.applyChrome(container);
  }
  function incarcaChrome(){
    var r=prefix();
    var clasa=(document.body&&document.body.getAttribute("data-clasa"))||"";
    var h=document.getElementById("header");
    if(h){
      fetch(r+"partials/header.html").then(function(resp){if(!resp.ok)throw new Error("HTTP "+resp.status);return resp.text();})
        .then(function(txt){h.innerHTML=rescrieHref(txt,r);marcheaza(h,clasa);leagaLimba(h);})
        .catch(function(){h.innerHTML=antet(r,clasa);marcheaza(h,clasa);leagaLimba(h);});
    }
    var f=document.getElementById("footer");
    if(f){
      fetch(r+"partials/footer.html").then(function(resp){if(!resp.ok)throw new Error("HTTP "+resp.status);return resp.text();})
        .then(function(txt){f.innerHTML=rescrieHref(txt,r);if(window.I18N)I18N.applyChrome(f);})
        .catch(function(){f.innerHTML=subsol(r);});
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",incarcaChrome);
  else incarcaChrome();
})();
