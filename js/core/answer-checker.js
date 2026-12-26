/* Verificarea răspunsurilor deschise. Normalizează, compară cu toleranță,
   și înregistrează rezultatul NUMAI prin API-ul Progress (niciodată localStorage direct). */
(function(){
  "use strict";
  var DIAC={"ă":"a","â":"a","î":"i","ș":"s","ş":"s","ț":"t","ţ":"t","é":"e","è":"e","ö":"o","ü":"u"};
  function norm(s){
    if(s==null)return "";
    s=String(s).toLowerCase().trim();
    s=s.replace(/\u0304/g,"'");           // macron (ā) -> apostrof
    s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    s=s.split("").map(function(c){return DIAC[c]||c;}).join("");
    s=s.replace(/[.,;]+$/,"");
    s=s.replace(/\s+/g," ").replace(/\s*([+\-*/=⊕·()\[\],:;])\s*/g,"$1");
    return s.trim();
  }
  function numere(s){var m=String(s).match(/-?\d+(?:[.,]\d+)?/g);return m?m.map(function(x){return parseFloat(x.replace(",","."));}):[];}
  function parseNum(s){var m=String(s).replace(/\s/g,"").match(/-?\d+(?:[.,]\d+)?/);return m?parseFloat(m[0].replace(",",".")):NaN;}
  function eqSet(a,b){if(a.length!==b.length)return false;var s=a.slice().sort().join("|");return s===b.slice().sort().join("|");}
  function check(q,raspunsUtilizator){
    var tip=q.tip, exp=q.raspuns, tol=(typeof q.toleranta==="number")?q.toleranta:0;
    if(tip==="mcq"){return {corect:norm(raspunsUtilizator)===norm(exp)};}
    if(tip==="multi"){
      var a=Array.isArray(raspunsUtilizator)?raspunsUtilizator:[raspunsUtilizator];
      var e=Array.isArray(exp)?exp:[exp];
      return {corect:eqSet(a.map(norm),e.map(norm))};
    }
    if(tip==="truefalse"){
      var u=(raspunsUtilizator===true||raspunsUtilizator==="true"||raspunsUtilizator==="adevărat"||raspunsUtilizator==="adevarat");
      return {corect:u===!!exp};
    }
    if(tip==="numeric"||tip==="calc"){
      var a=parseNum(raspunsUtilizator), b=parseNum(exp);
      if(isNaN(a)||isNaN(b))return {corect:false};
      return {corect:Math.abs(a-b)<=tol};
    }
    if(tip==="ordering"){
      var a=Array.isArray(raspunsUtilizator)?raspunsUtilizator:[];
      var e=Array.isArray(exp)?exp:[];
      return {corect:a.length===e.length&&a.every(function(x,i){return norm(x)===norm(e[i]);})};
    }
    if(tip==="match"){
      var ok=true, keys=Object.keys(exp||{});
      keys.forEach(function(k){if(norm((raspunsUtilizator||{})[k])!==norm(exp[k]))ok=false;});
      return {corect:ok&&keys.length>0};
    }
    // text / short: egalitate normalizată, incluziune, sau toate numerele din răspunsul așteptat.
    // Compararea compactă (fără spații, fără prefixe 0b/0x) prinde și "1100 0001" sau "0b11000001".
    var nu=norm(raspunsUtilizator), ne=norm(exp);
    if(!nu)return {corect:false};
    if(nu===ne||nu.indexOf(ne)>-1||ne.indexOf(nu)>-1)return {corect:true};
    var compact=function(s){return norm(s).replace(/\s+/g,"").replace(/^0b/,"").replace(/^0x/,"");};
    if(compact(raspunsUtilizator)===compact(exp))return {corect:true};
    var neNum=numere(exp), nuNum=numere(raspunsUtilizator);
    if(neNum.length&&neNum.every(function(n){return nuNum.indexOf(n)>-1;}))return {corect:true};
    // Răspunsurile scurte dintr-un singur cuvânt / o singură valoare se pot verifica automat:
    // dacă nimic n-a potrivit, răspunsul e greșit — nu "incert". Doar explicațiile în proză
    // rămân la marcare manuală ("Nu pot verifica automat...").
    if(ne.indexOf(" ")===-1)return {corect:false};
    return {corect:false, auto:"incert"};
  }
  window.AnswerChecker={
    normalize:norm, check:check,
    record:function(clasa,sapt,id,corect){if(window.Progress)Progress.recordExercise(clasa,sapt,id,!!corect);}
  };
})();
