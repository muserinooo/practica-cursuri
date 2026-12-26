/* i18n.js — suport RO/EN pentru site.
   Pagini cu geamăn EN (același director, index-en.html): hub, indexul de clasă,
   cele 12 săptămâni, glosar, resurse, progres, cele 11 laboratoare, clasa Informatică Aplicată și cele 2 laboratoare ale ei.
   Comutatorul din antet navighează între gemeni; pe paginile fără geamăn
   (Algebră, Analiză) comută doar textele din antet/subsol, pe loc.
   Alegerea se păstrează în localStorage ("st:lang"). La încărcare NU se
   redirecționează: URL-ul e sursa adevărului, iar preferința salvată se
   aliniază la limba paginii (doar pe paginile cu geamăn) — altfel un link
   direct către geamănul EN ar fi trimis înapoi la pagina RO.
   Textele dinamice din quiz/widgets/hub/glosar se iau din dicționarul de mai jos. */
(function(){
  "use strict";
  var CHEIE = "st:lang";
  /* Directoare (sufixe de cale) care au geamăn index-en.html. "" = rădăcina site-ului. */
  var GEMENI = ["",
    "classes/logica/",
    "classes/logica/saptamana-00/","classes/logica/saptamana-01/","classes/logica/saptamana-02/",
    "classes/logica/saptamana-03/","classes/logica/saptamana-04/","classes/logica/saptamana-05/",
    "classes/logica/saptamana-06/","classes/logica/saptamana-07/","classes/logica/saptamana-08/",
    "classes/logica/saptamana-09/","classes/logica/saptamana-10/","classes/logica/saptamana-11/",
    "classes/logica/glosar/","classes/logica/resurse/",
    "classes/logica/labs/numere/","classes/logica/labs/coduri/","classes/logica/labs/circuite/",
    "classes/logica/labs/karnaugh/","classes/logica/labs/booleana/","classes/logica/labs/mux/",
    "classes/logica/labs/decodor/","classes/logica/labs/bistabili/","classes/logica/labs/numaratoare/",
    "classes/logica/labs/registre/","classes/logica/labs/fsm/",
    "pages/progres/",
    "classes/informatica/","classes/informatica/labs/writer/","classes/informatica/labs/calc/"];
  var DICT = {
    ro: {
      "chrome.brand":"Practică interactivă","chrome.toate":"Toate clasele",
      "chrome.logica":"Proiectare Logică","chrome.resurse":"Resurse","chrome.glosar":"Glosar",
      "chrome.progres":"Progres","chrome.clasa":"Clasa: {x}",
      "chrome.clasa.logica":"logica","chrome.clasa.algebra":"algebră","chrome.clasa.analiza":"analiză","chrome.clasa.informatica":"Informatică Aplicată",
      "chrome.limba":"Limbă / Language",
      "chrome.nav":"Navigație principală",
      "chrome.footer1":"Site de practică — exerciții, quizuri și laboratoare. Conținut original de exercițiu; materialele de curs rămân în arhiva cursului, nu pe site.",
      "q.tip.mcq":"grilă","q.tip.multi":"grilă multiplă","q.tip.truefalse":"adevărat / fals",
      "q.tip.numeric":"numeric","q.tip.text":"răspuns deschis","q.tip.short":"răspuns scurt",
      "q.tip.ordering":"ordonare","q.tip.match":"potrivire","q.tip.calc":"calcul",
      "q.adevarat":"Adevărat","q.fals":"Fals","q.scrieNumar":"Scrie numărul…",
      "q.scrieScurt":"Răspuns scurt…","q.scrieRaspuns":"Scrie răspunsul…",
      "q.ordoneaza":"Apasă ↑ / ↓ ca să pui pașii în ordine (atingere, nu tragere).",
      "q.sus":"Mută în sus","q.jos":"Mută în jos",
      "q.potriveste":"Atinge un termen din stânga, apoi perechea lui din dreapta.",
      "q.alegeTF":"Alege Adevărat sau Fals.","q.corect":"Corect ✓",
      "q.incert":"Nu pot verifica automat acest răspuns — compară-l cu răspunsul de mai jos și marchează singur.",
      "q.gresit":"Nu e corect. Încearcă din nou sau arată răspunsul.",
      "q.marcatCorect":"Marcat ca și corect ✓",
      "q.marcatGresit":"Marcat ca greșit — revino după ce recitești teoria.",
      "q.raspuns":"Răspuns:","q.deCe":"De ce:","q.tiAiesit":"Ți-a ieșit?",
      "q.da":"Da, e corect","q.nu":"Nu, greșit","q.verifica":"Verifică","q.arata":"Arată răspunsul",
      "q.intro":"Quiz scurt: {n} întrebări din banca săptămânii. Răspunsurile se verifică pe loc.",
      "q.incepe":"Începe quizul","q.intrebarea":"Întrebarea {a} din {b}","q.urmatoarea":"Următoarea →",
      "q.gata":"Gata! Scor: {a} / {b}.","q.reia":"Reia quizul",
      "q.eroare":"Nu s-au putut încărca întrebările. Verifică conexiunea și reîncarcă pagina.",
      "w.zecimal":"Zecimal","w.outBinar":"binar: {a} · hexa: {b} · BCD: {c}",
      "w.atingeRand":"Atinge un rând ca să-l evidențiezi.",
      "w.randul":"Rândul {i}: A={a}, B={b} → XOR={x}, XNOR={n}",
      "w.celule":"{n} celule de 1 — grupează-le în suprafețe de 1, 2, 4 sau 8 celule adiacente.",
      "w.selectiiDcd":"Selecții S₂ S₁ S₀ (atinge ca să comuți):",
      "w.enable":"Enable: {e} ({s})","w.validat":"validat","w.blocat":"blocat",
      "w.toateUnu":"Toate ieșirile sunt 1 (blocat de Enable).",
      "w.iesirea":"Ieșirea {c} este 0 (activă), restul sunt 1. Cod de selecție: {c}.",
      "w.selectiiMux":"Selecții S₁ S₀:","w.dateMux":"Intrări de date I₀…I₃ (atinge ca să comuți):",
      "w.selectia":"Selecția {k} → Y = I{k} = {v}.",
      "w.ffText":"Bistabil JK, J = K = 1. Apasă „Tact de ceas” ca să basculezi.",
      "w.tact":"Tact de ceas ↑","w.clr":"CLR = 0 (șterge)","w.q":"Q = {q} · Q̄ = {n}",
      "w.counterText":"Numărător binar pe 4 biți (asincron, pas cu pas):",
      "w.tactPlus":"Tact +1","w.reset":"Reset",
      "w.starea":"Starea: {b} = {v} (Q₃Q₂Q₁Q₀)",
      "w.shiftText":"Registru de deplasare pe 4 biți, spre dreapta; intrarea serială e 1.",
      "w.tactDepl":"Tact (deplasează)","w.resetShift":"Reset (0101)",
      "w.continut":"Conținut: {b} — bitul din dreapta iese, 1 intră la stânga.",
      "w.fsmText":"Automat Moore: numărător Gray pe 2 biți. x = 0 numără înainte, x = 1 înapoi.",
      "w.tactFsm":"Tact","w.stareaFsm":"Starea: {b} (Q₁Q₀) · Z₁Z₀ = {z}",
      "h.continua":"Continuă","h.incepe":"Începe","h.curs":"Curs · {n} săptămâni",
      "h.practica":"Practică","h.laburi":" · {n} laboratoare","h.completat":"{p}% completat",
      "h.progresTotal":"Progres total: {p}%",
      "h.nicioClasa":"Nicio clasă disponibilă momentan.",
      "h.eroareClase":"Nu s-au putut încărca clasele. Verifică conexiunea și reîncarcă pagina.",
      "h.continuaBtn":"Continuă →",
      "f.play":"Redă","f.pause":"Pauză","f.step":"Pas","f.reset":"De la capăt",
      "f.fwd":"înainte","f.bwd":"înapoi","f.state":"starea {s}","f.shiftOut":"a ieșit {v}",
      "f.resturi":"resturile, citite de jos în sus →","f.rest":"rest",
      "g.inchide":"Închide definiția"
    },
    en: {
      "chrome.brand":"Interactive Practice","chrome.toate":"All classes",
      "chrome.logica":"Digital Logic Design","chrome.resurse":"Resources","chrome.glosar":"Glossary",
      "chrome.progres":"Progress","chrome.clasa":"Class: {x}",
      "chrome.clasa.logica":"Digital Logic","chrome.clasa.algebra":"Linear Algebra","chrome.clasa.analiza":"Mathematical Analysis","chrome.clasa.informatica":"Applied Informatics",
      "chrome.limba":"Language",
      "chrome.nav":"Main navigation",
      "chrome.footer1":"Practice site — exercises, quizzes and labs. Original practice content; course materials stay in the course archive, not on this site.",
      "q.tip.mcq":"multiple choice","q.tip.multi":"multiple answer","q.tip.truefalse":"true / false",
      "q.tip.numeric":"numeric","q.tip.text":"open answer","q.tip.short":"short answer",
      "q.tip.ordering":"ordering","q.tip.match":"matching","q.tip.calc":"calculation",
      "q.adevarat":"True","q.fals":"False","q.scrieNumar":"Write the number…",
      "q.scrieScurt":"Short answer…","q.scrieRaspuns":"Write your answer…",
      "q.ordoneaza":"Use ↑ / ↓ to put the steps in order (tap, don't drag).",
      "q.sus":"Move up","q.jos":"Move down",
      "q.potriveste":"Tap a term on the left, then its match on the right.",
      "q.alegeTF":"Choose True or False.","q.corect":"Correct ✓",
      "q.incert":"I can't check this answer automatically — compare it with the answer below and mark it yourself.",
      "q.gresit":"Not correct. Try again or show the answer.",
      "q.marcatCorect":"Marked as correct ✓",
      "q.marcatGresit":"Marked as wrong — review the theory and come back.",
      "q.raspuns":"Answer:","q.deCe":"Why:","q.tiAiesit":"Did you get it?",
      "q.da":"Yes, correct","q.nu":"No, wrong","q.verifica":"Check","q.arata":"Show answer",
      "q.intro":"Short quiz: {n} questions from this week's bank. Answers are checked on the spot.",
      "q.incepe":"Start quiz","q.intrebarea":"Question {a} of {b}","q.urmatoarea":"Next →",
      "q.gata":"Done! Score: {a} / {b}.","q.reia":"Retry quiz",
      "q.eroare":"Couldn't load the questions. Check your connection and reload the page.",
      "w.zecimal":"Decimal","w.outBinar":"binary: {a} · hex: {b} · BCD: {c}",
      "w.atingeRand":"Tap a row to highlight it.",
      "w.randul":"Row {i}: A={a}, B={b} → XOR={x}, XNOR={n}",
      "w.celule":"{n} cells with 1 — group them into blocks of 1, 2, 4 or 8 adjacent cells.",
      "w.selectiiDcd":"Select lines S₂ S₁ S₀ (tap to toggle):",
      "w.enable":"Enable: {e} ({s})","w.validat":"enabled","w.blocat":"disabled",
      "w.toateUnu":"All outputs are 1 (blocked by Enable).",
      "w.iesirea":"Output {c} is 0 (active), the rest are 1. Select code: {c}.",
      "w.selectiiMux":"Select lines S₁ S₀:","w.dateMux":"Data inputs I₀…I₃ (tap to toggle):",
      "w.selectia":"Select {k} → Y = I{k} = {v}.",
      "w.ffText":"JK flip-flop, J = K = 1. Press “Clock tick” to toggle.",
      "w.tact":"Clock tick ↑","w.clr":"CLR = 0 (clear)","w.q":"Q = {q} · Q̄ = {n}",
      "w.counterText":"4-bit binary counter (asynchronous, step by step):",
      "w.tactPlus":"Tick +1","w.reset":"Reset",
      "w.starea":"State: {b} = {v} (Q₃Q₂Q₁Q₀)",
      "w.shiftText":"4-bit shift register, shifting right; serial input is 1.",
      "w.tactDepl":"Tick (shift)","w.resetShift":"Reset (0101)",
      "w.continut":"Contents: {b} — the rightmost bit leaves, 1 enters on the left.",
      "w.fsmText":"Moore machine: 2-bit Gray counter. x = 0 counts up, x = 1 counts down.",
      "w.tactFsm":"Tick","w.stareaFsm":"State: {b} (Q₁Q₀) · Z₁Z₀ = {z}",
      "h.continua":"Continue","h.incepe":"Start","h.curs":"Course · {n} weeks",
      "h.practica":"Practice","h.laburi":" · {n} labs","h.completat":"{p}% complete",
      "h.progresTotal":"Total progress: {p}%",
      "h.nicioClasa":"No classes available at the moment.",
      "h.eroareClase":"Couldn't load the classes. Check your connection and reload the page.",
      "h.continuaBtn":"Continue →",
      "f.play":"Play","f.pause":"Pause","f.step":"Step","f.reset":"Restart",
      "f.fwd":"forward","f.bwd":"backward","f.state":"state {s}","f.shiftOut":"out: {v}",
      "f.resturi":"remainders, read bottom to top →","f.rest":"remainder",
      "g.inchide":"Close definition"
    }
  };
  function stored(){
    try{ var v=localStorage.getItem(CHEIE); return (v==="en"||v==="ro")?v:null; }catch(e){ return null; }
  }
  function pageLang(){
    return (document.documentElement.getAttribute("lang")||"ro").slice(0,2)==="en" ? "en" : "ro";
  }
  function lang(){
    var s=stored(); return s ? s : pageLang();
  }
  function t(key, vars){
    var d=DICT[lang()]||DICT.ro, s=(d&&d[key]!=null)?d[key]:((DICT.ro[key]!=null)?DICT.ro[key]:key);
    if(vars) Object.keys(vars).forEach(function(k){ s=s.split("{"+k+"}").join(String(vars[k])); });
    return s;
  }
  /* Titluri de activitate salvate în română în localStorage (progress.js):
     la afișarea în engleză se traduc fragmentele cunoscute. */
  function actTitle(ro){
    if(lang()!=="en") return ro;
    return String(ro||"")
      .replace(/Proiectare Logică/g,"Digital Logic Design")
      .replace(/Săptămâna/g,"Week")
      .replace(/exercițiu/g,"exercise").replace(/obiectiv/g,"objective")
      .replace(/laborator/g,"lab").replace(/Laborator/g,"Lab");
  }
  function dirOf(path){
    var p=String(path||"").split("?")[0].split("#")[0];
    if(!/\/$/.test(p)) p=p.replace(/[^\/]*$/,"");
    return p;
  }
  function isRootDir(dir){
    return dir.split("/").filter(Boolean).length<=1;
  }
  function twinDir(dir){
    for(var i=0;i<GEMENI.length;i++){
      var e=GEMENI[i];
      if(e===""){ if(isRootDir(dir)) return ""; }
      else if(dir.slice(-e.length)===e) return e;
    }
    return null;
  }
  /* URL-ul geamănului paginii curente în limba l ("ro"/"en"), sau null dacă pagina n-are geamăn. */
  function twinUrl(l){
    var path=location.pathname;
    var isEn=/\/index-en\.html$/.test(path);
    var dir=dirOf(path);
    if(l==="en"){
      if(isEn) return null;
      if(twinDir(dir)==null) return null;
      return dir+"index-en.html";
    }
    if(!isEn) return null;
    return dir===""?"/":dir;
  }
  function setLang(l){
    if(l!=="en"&&l!=="ro") return;
    try{ localStorage.setItem(CHEIE,l); }catch(e){}
    var u=twinUrl(l);
    if(u){ location.href=u; return; }
    /* Pagină fără geamăn (Algebră/Analiză): comutare pe loc. */
    document.documentElement.setAttribute("lang",l);
    applyChrome(document);
    try{ window.dispatchEvent(new CustomEvent("limba:schimbata",{detail:{lang:l}})); }catch(e){}
  }
  /* Traduce antetul/subsolul injectat: elemente [data-i18n] / [data-i18n-aria]
     și starea comutatorului de limbă. */
  function applyChrome(root){
    root=root||document;
    var L=lang();
    root.querySelectorAll("[data-i18n]").forEach(function(el){
      el.textContent=t(el.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-aria]").forEach(function(el){
      el.setAttribute("aria-label",t(el.getAttribute("data-i18n-aria")));
    });
    root.querySelectorAll(".lang-toggle [data-lang]").forEach(function(b){
      var on=b.getAttribute("data-lang")===L;
      b.setAttribute("aria-pressed",on?"true":"false");
      b.classList.toggle("activ",on);
    });
  }
  window.I18N={lang:lang,t:t,setLang:setLang,applyChrome:applyChrome,
    twinUrl:twinUrl,actTitle:actTitle,pageLang:pageLang};
  /* Fără redirecționare la încărcare: URL-ul e sursa adevărului. Pe paginile
     cu geamăn, preferința salvată se aliniază la limba paginii, ca un link
     direct către geamănul EN să nu mai fie trimis înapoi la pagina RO.
     Pe paginile fără geamăn (Algebră, Analiză) preferința nu se atinge,
     pentru că acolo comutarea e doar pe loc, în antet/subsol. */
  (function(){
    if (twinUrl("en") || twinUrl("ro")){
      try{ localStorage.setItem(CHEIE, pageLang()); }catch(e){}
    }
  })();
})();
