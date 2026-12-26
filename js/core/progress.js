/* API comun de progres — singurul loc care atinge localStorage.
   Expus sub ambele nume, window.Progres și window.Progress.
   Chei versionate, cu namespace per clasă (st:<clasa>:progres:v1).
   setProgress rutează cheile "lab:*" spre laburi și "quiz:*" spre quizuri,
   ca tabloul de progres și hubul să le poată număra. */
(function(){
  "use strict";
  var CHEI={global:"st:global:progres:v1",logica:"st:logica:progres:v1",
    algebra:"st:algebra:progres:v1",analiza:"st:analiza:progres:v1",
    prefs:"st:global:prefs:v1"};
  function citesteCheie(k){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v==="object"?v:null;}catch(e){return null;}}
  function scrieCheie(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}window.dispatchEvent(new CustomEvent("progres:schimbat",{detail:{key:k}}));}
  function azi(){return new Date().toISOString().slice(0,10);}
  function golClasa(){return {version:1,progres:0,ultima:null,quizuri:{},laburi:{},exercitii:{},obiective:{}};}
  function golGlobal(){return {version:1,streak:{zile:0,ultimaZi:null},ultimaActivitate:null};}
  function incarca(clasa){var st=citesteCheie(CHEI[clasa])||golClasa();
    st.quizuri=st.quizuri||{};st.laburi=st.laburi||{};st.exercitii=st.exercitii||{};st.obiective=st.obiective||{};
    return st;}
  function incarcaGlobal(){var g=citesteCheie(CHEI.global)||golGlobal();
    g.streak=g.streak||{zile:0,ultimaZi:null};return g;}
  function atingeStreak(){var g=incarcaGlobal(),d=azi();
    if(g.streak.ultimaZi===d){/* aceeași zi */}
    else if(g.streak.ultimaZi){var prev=new Date(g.streak.ultimaZi),now=new Date(d);
      g.streak.zile=((now-prev)/864e5===1)?(g.streak.zile||0)+1:1;g.streak.ultimaZi=d;}
    else{g.streak={zile:1,ultimaZi:d};}
    scrieCheie(CHEI.global,g);return g;}
  function salveaza(clasa,st){st.ultima=azi();scrieCheie(CHEI[clasa],st);atingeStreak();}
  function medieValori(o){var ks=Object.keys(o||{});if(!ks.length)return null;
    var s=0;ks.forEach(function(k){s+=Number(o[k])||0;});return s/ks.length;}
  function fractieExercitii(st){var tot=0,cor=0;
    Object.keys(st.exercitii||{}).forEach(function(s){Object.keys(st.exercitii[s]).forEach(function(id){tot++;if(st.exercitii[s][id])cor++;});});
    return tot?cor/tot:null;}
  function fractieObiective(st){var tot=0,cor=0;
    Object.keys(st.obiective||{}).forEach(function(s){Object.keys(st.obiective[s]).forEach(function(i){tot++;if(st.obiective[s][i])cor++;});});
    return tot?cor/tot:null;}
  function calculeazaProgres(st){var p=[];
    [medieValori(st.quizuri),medieValori(st.laburi),fractieExercitii(st),fractieObiective(st)].forEach(function(v){if(v!=null)p.push(v);});
    if(p.length)return p.reduce(function(a,b){return a+b;},0)/p.length;
    return (typeof st.progres==="number")?st.progres:0;}
  function fractieSaptamana(st,sapt){var p=[];
    var q=st.quizuri&&st.quizuri[sapt];
    if(q!=null)p.push(typeof q==="number"?q:(q.total?(q.scor/q.total):0));
    if(st.exercitii&&st.exercitii[sapt]){var ks=Object.keys(st.exercitii[sapt]);
      if(ks.length)p.push(ks.filter(function(id){return st.exercitii[sapt][id];}).length/ks.length);}
    if(st.obiective&&st.obiective[sapt]){var os=Object.values(st.obiective[sapt]);
      if(os.length)p.push(os.filter(Boolean).length/os.length);}
    return p.length?p.reduce(function(a,b){return a+b;},0)/p.length:0;}
  function linkSaptamana(sapt){var n=parseInt(String(sapt).replace(/\D/g,""),10);
    return "classes/logica/saptamana-"+("0"+n).slice(-2)+"/";}
  function noteazaActivitate(clasa,saptamana,tip,titlu,link){var g=incarcaGlobal();
    g.ultimaActivitate={clasa:clasa,saptamana:saptamana||null,tip:tip||null,titlu:titlu||null,link:link||null,data:azi()};
    scrieCheie(CHEI.global,g);}
  var api={
    CHEI:CHEI,
    citesteCheie:citesteCheie,
    scrieCheie:scrieCheie,
    getProgress:function(clasa){var st=incarca(clasa);st.progres=calculeazaProgres(st);return st;},
    setProgress:function(clasa,cheie,valoare){var st=incarca(clasa);
      if(cheie.indexOf("lab:")===0)st.laburi[cheie.slice(4)]=valoare;
      else if(cheie.indexOf("quiz:")===0)st.quizuri[cheie.slice(5)]=valoare;
      st[cheie]=valoare;salveaza(clasa,st);return st;},
    recordQuiz:function(clasa,sapt,scor,total){var st=incarca(clasa);
      st.quizuri[sapt]=total?(scor/total):0;
      noteazaActivitate(clasa,"Săptămâna "+String(sapt).replace(/\D/g,""),"quiz","Proiectare Logică — "+sapt,linkSaptamana(sapt));
      salveaza(clasa,st);},
    recordExercise:function(clasa,sapt,id,corect){var st=incarca(clasa);
      st.exercitii[sapt]=st.exercitii[sapt]||{};st.exercitii[sapt][id]=!!corect;
      noteazaActivitate(clasa,"Săptămâna "+String(sapt).replace(/\D/g,""),"exercițiu","Proiectare Logică — "+sapt,linkSaptamana(sapt));
      salveaza(clasa,st);},
    recordObjective:function(clasa,sapt,idx,bifat){var st=incarca(clasa);
      st.obiective[sapt]=st.obiective[sapt]||{};st.obiective[sapt][idx]=!!bifat;
      noteazaActivitate(clasa,"Săptămâna "+String(sapt).replace(/\D/g,""),"obiectiv","Proiectare Logică — "+sapt,linkSaptamana(sapt));
      salveaza(clasa,st);},
    recordLab:function(clasa,id,valoare){var st=incarca(clasa);
      st.laburi[id]=(valoare==null?1:valoare);
      noteazaActivitate(clasa,null,"laborator","Laborator "+id,"classes/logica/labs/"+id+"/");
      salveaza(clasa,st);},
    getGlobalProgress:function(){return incarcaGlobal();},
    ultimaActivitate:function(){return incarcaGlobal().ultimaActivitate||null;},
    exportProgress:function(){var out={version:1,clase:{}};
      ["logica","algebra","analiza"].forEach(function(c){out.clase[c]=incarca(c);});
      out.global=incarcaGlobal();out.streak=out.global.streak;return JSON.stringify(out,null,2);},
    importProgress:function(json){try{var d=JSON.parse(json);
      if(!d||d.version!==1)return false;
      Object.keys(d.clase||{}).forEach(function(c){if(CHEI[c])scrieCheie(CHEI[c],d.clase[c]);});
      if(d.global)scrieCheie(CHEI.global,d.global);
      else if(d.streak){var g=incarcaGlobal();g.streak=d.streak;scrieCheie(CHEI.global,g);}
      return true;}catch(e){return false;}},
    reseteazaTot:function(){Object.keys(CHEI).forEach(function(k){try{localStorage.removeItem(CHEI[k]);}catch(e){}});
      window.dispatchEvent(new CustomEvent("progres:schimbat"));},
    procentSaptamana:function(clasa,sapt){var st=incarca(clasa);return Math.round(100*fractieSaptamana(st,sapt));}
  };
  window.Progres=api;
  window.Progress=api;
  function paint(){
    document.querySelectorAll("[data-progress]").forEach(function(elm){
      var clasa=elm.getAttribute("data-clasa")||"logica",sapt=elm.getAttribute("data-saptamana");
      var p=sapt?api.procentSaptamana(clasa,sapt):Math.round(100*(api.getProgress(clasa).progres||0));
      var bar=elm.querySelector(".prog>i");if(bar)bar.style.width=p+"%";
      var txt=elm.querySelector("[data-procent]");if(txt)txt.textContent=p+"%";
    });
  }
  document.addEventListener("DOMContentLoaded",paint);
  window.addEventListener("progres:schimbat",paint);
})();
