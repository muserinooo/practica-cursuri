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
  function canon(s){
    return String(s==null?"":s).replace(/\u2260/g,"<>").normalize("NFKD")
      .replace(/[\u0304\u0305\u00af\u203e]/g,"'").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase().replace(/[\u2019\u2032]/g,"'").replace(/[!~\u00ac]\s*([a-z]\d*)/g,"$1'")
      .replace(/[\s\u00b7*]/g,"").replace(/[.;,]+$/,"").replace(/^0[bx]/,"").replace(/^[fy]=/,"");
  }
  /* "x+y·z'" -> same key in any order of terms / literals */
  function sopKey(s){
    if(!/^([a-z]\d?'*)+(\+([a-z]\d?'*)+)*$/.test(s))return null;
    return s.split("+").map(function(t){return t.match(/[a-z]\d?'*/g).sort().join("");}).sort().join("+");
  }
  function checkText(q,user){
    var u=canon(user); if(!u)return {corect:false};
    var good=[q.raspuns].concat(q.accepta||[]);
    for(var i=0;i<good.length;i++){
      var e=canon(good[i]); if(u===e)return {corect:true};
      var ku=sopKey(u), ke=sopKey(e); if(ku&&ke&&ku===ke)return {corect:true};
      /* answers that are only numbers, optionally labelled (a) (b): same numbers, same order */
      var bare=String(good[i]).replace(/\([ab]\)/g,"");
      if(/\([ab]\)/.test(good[i]) && /^[\d\s;,]+$/.test(bare)){
        var n=function(x){return (String(x).replace(/\([ab]\)/g,"").match(/\d+/g)||[]).join("|");};
        if(n(user)===n(good[i]))return {corect:true};
      }
    }
    /* short symbolic answers are graded; prose is self-marked, never auto-accepted */
    var e0=canon(q.raspuns);
    if(String(q.raspuns).length<=12 && /^[a-z0-9'+^⊕()]+$/.test(e0))return {corect:false};
    return {corect:false,auto:"incert"};
  }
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
      var s=String(raspunsUtilizator).replace(/\u2212/g,"-").trim();
      var m=s.match(/-?\d+([.,]\d+)?/g);
      if(!m||m.length!==1||/^[a-z]/i.test(s)) return {corect:false};   // rejects "x5"
      var a=parseNum(s), b=parseNum(String(exp).replace(/\u2212/g,"-"));
      if(isNaN(a)||isNaN(b)) return {corect:false};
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
    // text / short:
    return checkText(q,raspunsUtilizator);
  }
  window.AnswerChecker={
    normalize:norm, check:check,
    record:function(clasa,sapt,id,corect){if(window.Progress)Progress.recordExercise(clasa,sapt,id,!!corect);}
  };
})();
