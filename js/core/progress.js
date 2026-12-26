/* API comun de progres — singurul loc care atinge localStorage.
   Expus sub ambele nume, window.Progres și window.Progress.
   Chei versionate, cu namespace per clasă (st:<clasa>:progres:v1).
   setProgress rutează cheile "lab:*" spre laburi și "quiz:*" spre quizuri,
   ca tabloul de progres și hubul să le poată număra. */
(function(){
  "use strict";
  var CHEI={global:"st:global:progres:v1",logica:"st:logica:progres:v1",
    algebra:"st:algebra:progres:v1",analiza:"st:analiza:progres:v1",
    informatica:"st:informatica:progres:v1",
    prefs:"st:global:prefs:v1"};
  /* Nume de clase pentru titlurile de activitate (niciodată text din import). */
  var TITLU_CLASA={logica:"Proiectare Logică",algebra:"Algebră Liniară",
    analiza:"Analiză Matematică",informatica:"Informatică Aplicată"};
  var DATA_RE=/^\d{4}-\d{2}-\d{2}$/;
  function eData(s){return typeof s==="string"&&DATA_RE.test(s);}
  function eNumar(v,min,max){return typeof v==="number"&&isFinite(v)&&v>=min&&v<=max;}
  /* Link intern sigur: doar căi relative din site, fără "..", fără scheme. */
  function eLink(u){return typeof u==="string"&&/^(classes|pages)\/[A-Za-z0-9._\-\/]+\/$/.test(u)&&u.indexOf("..")<0;}
  /* Curăță o înregistrare de clasă citită din localStorage: păstrează doar
     cheile cunoscute, cu tipurile așteptate; orice altceva se aruncă (un fișier
     de progres importat înainte de validare nu poate strecura HTML/JS). */
  function curataClasa(st){
    if(!st||typeof st!=="object")return golClasa();
    var cur=golClasa();
    if(eNumar(st.progres,0,1))cur.progres=st.progres;
    cur.ultima=eData(st.ultima)?st.ultima:null;
    [["quizuri",1],["laburi",1]].forEach(function(p){
      var src=st[p[0]];
      if(src&&typeof src==="object")Object.keys(src).forEach(function(k){
        if(eNumar(src[k],0,1))cur[p[0]][k]=src[k];});
    });
    [["exercitii"],["obiective"]].forEach(function(p){
      var src=st[p[0]];
      if(src&&typeof src==="object")Object.keys(src).forEach(function(k){
        var grp=src[k];
        if(grp&&typeof grp==="object"){cur[p[0]][k]={};
          Object.keys(grp).forEach(function(id){
            if(typeof grp[id]==="boolean")cur[p[0]][k][id]=grp[id];});}});
    });
    /* setProgress oglindește cheia și la nivelul de sus ("lab:writer": 1) —
       e legitimă, se păstrează. */
    Object.keys(st).forEach(function(k){
      if(/^(lab|quiz):[A-Za-z0-9_\-]+$/.test(k)&&eNumar(st[k],0,1))cur[k]=st[k];});
    return cur;
  }
  function curataGlobal(g){
    if(!g||typeof g!=="object")return golGlobal();
    var cur=golGlobal();
    if(g.streak&&typeof g.streak==="object"){
      if(eNumar(g.streak.zile,0,100000))cur.streak.zile=g.streak.zile;
      if(eData(g.streak.ultimaZi))cur.streak.ultimaZi=g.streak.ultimaZi;
    }
    var a=g.ultimaActivitate;
    if(a&&typeof a==="object"){
      var ok=true;
      ["clasa","tip","titlu","saptamana","data"].forEach(function(k){
        if(a[k]!=null&&typeof a[k]!=="string")ok=false;});
      if(a.clasa!=null&&!TITLU_CLASA[a.clasa])ok=false;
      if(a.link!=null&&!eLink(a.link))ok=false;
      if(a.data!=null&&!eData(a.data))ok=false;
      if(ok)cur.ultimaActivitate={clasa:a.clasa||null,tip:a.tip||null,
        titlu:a.titlu||null,saptamana:a.saptamana||null,link:a.link||null,data:a.data||null};
    }
    return cur;
  }
  /* Validarea strictă a unui export importat: orice abatere respinge tot
     fișierul (return false). Se validează exact forma produsă de export. */
  function validClasa(st){
    if(!st||typeof st!=="object")return false;
    var ok=true;
    Object.keys(st).forEach(function(k){
      if(["version","progres","ultima","quizuri","laburi","exercitii","obiective"].indexOf(k)>=0)return;
      if(/^(lab|quiz):[A-Za-z0-9_\-]+$/.test(k)&&eNumar(st[k],0,1))return;
      ok=false;
    });
    if(!ok)return false;
    if(st.version!=null&&st.version!==1)return false;
    if(st.progres!=null&&!eNumar(st.progres,0,1))return false;
    if(st.ultima!=null&&!eData(st.ultima))return false;
    var numereOk=true;
    ["quizuri","laburi"].forEach(function(p){
      var src=st[p];
      if(src==null)return;
      if(typeof src!=="object")numereOk=false;
      else Object.keys(src).forEach(function(k){if(!eNumar(src[k],0,1))numereOk=false;});
    });
    if(!numereOk)return false;
    var boolOk=true;
    ["exercitii","obiective"].forEach(function(p){
      var src=st[p];
      if(src==null)return;
      if(typeof src!=="object")boolOk=false;
      else Object.keys(src).forEach(function(k){
        var grp=src[k];
        if(!grp||typeof grp!=="object")boolOk=false;
        else Object.keys(grp).forEach(function(id){if(typeof grp[id]!=="boolean")boolOk=false;});
      });
    });
    return boolOk;
  }
  function validGlobal(g){
    if(!g||typeof g!=="object")return false;
    if(Object.keys(g).some(function(k){return ["version","streak","ultimaActivitate","clase"].indexOf(k)<0;}))return false;
    if(g.version!=null&&g.version!==1)return false;
    /* "clase" este o rămășiță a schemei vechi (o scria migrations.js în
       înregistrarea globală); nu o mai citește nicio pagină. O acceptăm la
       import ca să nu respingem exporturi vechi, dar curataGlobal o aruncă:
       clasele se țin în cheile lor proprii. */
    if(g.clase!=null){
      if(typeof g.clase!=="object")return false;
      var cOk=true;
      Object.keys(g.clase).forEach(function(k){
        if(!TITLU_CLASA[k]||!validClasa(g.clase[k]))cOk=false;});
      if(!cOk)return false;
    }
    if(g.streak!=null){
      if(typeof g.streak!=="object")return false;
      if(g.streak.zile!=null&&!(eNumar(g.streak.zile,0,100000)&&g.streak.zile%1===0))return false;
      if(g.streak.ultimaZi!=null&&!eData(g.streak.ultimaZi))return false;
    }
    var a=g.ultimaActivitate;
    if(a!=null){
      if(typeof a!=="object")return false;
      if(Object.keys(a).some(function(k){return ["clasa","tip","titlu","saptamana","link","data"].indexOf(k)<0;}))return false;
      if(a.clasa!=null&&(typeof a.clasa!=="string"||!TITLU_CLASA[a.clasa]))return false;
      var sirOk=true;
      ["tip","titlu","saptamana"].forEach(function(k){if(a[k]!=null&&typeof a[k]!=="string")sirOk=false;});
      if(!sirOk)return false;
      if(a.link!=null&&!eLink(a.link))return false;
      if(a.data!=null&&!eData(a.data))return false;
    }
    return true;
  }
  function validImport(d){
    if(!d||typeof d!=="object"||d.version!==1)return false;
    if(Object.keys(d).some(function(k){return ["version","clase","global","streak"].indexOf(k)<0;}))return false;
    if(d.clase!=null){
      if(typeof d.clase!=="object")return false;
      var claseOk=true;
      Object.keys(d.clase).forEach(function(c){
        if(!CHEI[c]||c==="global"||c==="prefs"||!validClasa(d.clase[c]))claseOk=false;
      });
      if(!claseOk)return false;
    }
    if(d.global!=null&&!validGlobal(d.global))return false;
    if(d.streak!=null){
      if(typeof d.streak!=="object"||!eNumar(d.streak.zile,0,100000)||d.streak.zile%1!==0)return false;
      if(d.streak.ultimaZi!=null&&!eData(d.streak.ultimaZi))return false;
    }
    return true;
  }
  function citesteCheie(k){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v==="object"?v:null;}catch(e){return null;}}
  function scrieCheie(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}window.dispatchEvent(new CustomEvent("progres:schimbat",{detail:{key:k}}));}
  function azi(){return new Date().toLocaleDateString('sv');}
  function golClasa(){return {version:1,progres:0,ultima:null,quizuri:{},laburi:{},exercitii:{},obiective:{}};}
  function golGlobal(){return {version:1,streak:{zile:0,ultimaZi:null},ultimaActivitate:null};}
  function incarca(clasa){var st=curataClasa(citesteCheie(CHEI[clasa]));
    st.quizuri=st.quizuri||{};st.laburi=st.laburi||{};st.exercitii=st.exercitii||{};st.obiective=st.obiective||{};
    return st;}
  function incarcaGlobal(){var g=curataGlobal(citesteCheie(CHEI.global));
    g.streak=g.streak||{zile:0,ultimaZi:null};return g;}
  function atingeStreak(){var g=incarcaGlobal(),d=azi();
    if(g.streak.ultimaZi===d){/* aceeași zi */}
    else if(g.streak.ultimaZi){var prev=new Date(g.streak.ultimaZi),now=new Date(d);
      g.streak.zile=((now-prev)/864e5===1)?(g.streak.zile||0)+1:1;g.streak.ultimaZi=d;}
    else{g.streak={zile:1,ultimaZi:d};}
    scrieCheie(CHEI.global,g);return g;}
  function salveaza(clasa,st){if(!CHEI[clasa])return;st.ultima=azi();scrieCheie(CHEI[clasa],st);atingeStreak();}
  var TOTAL={ex:104,ob:50,lab:11,quiz:12};
  var TOTAL_LAB={algebra:14,analiza:12,informatica:2};
  var TOTAL_QUIZ={informatica:2};
  var EX=[6,10,8,6,9,8,12,10,10,10,7,8], OB=[4,5,4,4,4,4,5,4,4,4,4,4];
  function n(o){return Object.keys(o||{}).filter(function(k){return o[k]===true;}).length;}
  function sum(o){return Object.keys(o||{}).reduce(function(s,k){return s+(Number(o[k])||0);},0);}
  function calculeazaProgres(st,clasa){
    if(clasa==="algebra"||clasa==="analiza")return sum(st.laburi)/TOTAL_LAB[clasa];
    if(clasa==="informatica")
      /* 2 laboratoare + 2 quizuri (writer, calc): media celor două fracții. */
      return (sum(st.quizuri)/TOTAL_QUIZ.informatica + sum(st.laburi)/TOTAL_LAB.informatica)/2;
    // course (logica):
    var ex=0,ob=0; Object.keys(st.exercitii).forEach(function(s){ex+=n(st.exercitii[s]);});
    Object.keys(st.obiective).forEach(function(s){ob+=n(st.obiective[s]);});
    return (sum(st.quizuri)/TOTAL.quiz + sum(st.laburi)/TOTAL.lab + ex/TOTAL.ex + ob/TOTAL.ob)/4;
  }
  function fractieSaptamana(st,sapt){var p=[];
    var q=st.quizuri&&st.quizuri[sapt];
    if(q!=null)p.push(typeof q==="number"?q:(q.total?(q.scor/q.total):0));
    // week i = +sapt.slice(1): exercises n(st.exercitii[sapt])/EX[i], objectives n(st.obiective[sapt])/OB[i]
    var i=+String(sapt).slice(1);
    if(st.exercitii&&st.exercitii[sapt]&&EX[i]!=null)p.push(n(st.exercitii[sapt])/EX[i]);
    if(st.obiective&&st.obiective[sapt]&&OB[i]!=null)p.push(n(st.obiective[sapt])/OB[i]);
    if(st.laburi&&st.laburi[sapt]!=null)p.push(Number(st.laburi[sapt])||0);
    return p.length?p.reduce(function(a,b){return a+b;},0)/p.length:0;}
  function linkSaptamana(sapt){var n=parseInt(String(sapt).replace(/\D/g,""),10);
    return "classes/logica/saptamana-"+("0"+n).slice(-2)+"/";}
  /* Rută + etichetă de activitate per clasă: la Informatică, "săptămâna" e
     laboratorul (writer/calc), nu S0…S11 — vechea rută dădea
     classes/logica/saptamana-aN/ și titlul "Proiectare Logică". */
  function linkActivitate(clasa,sapt,tip,id){
    if(clasa==="informatica")return "classes/informatica/labs/"+(sapt||id)+"/";
    if(clasa==="algebra"||clasa==="analiza")return "classes/"+clasa+"/";
    if(tip==="laborator")return "classes/logica/labs/"+id+"/";
    return linkSaptamana(sapt);
  }
  function etichetaSaptamana(clasa,sapt){
    if(clasa==="informatica")return sapt==="writer"?"Laborator Writer":sapt==="calc"?"Laborator Calc":String(sapt);
    return "Săptămâna "+String(sapt).replace(/\D/g,"");
  }
  function noteazaActivitate(clasa,saptamana,tip,titlu,link){var g=incarcaGlobal();
    g.ultimaActivitate={clasa:clasa,saptamana:saptamana||null,tip:tip||null,titlu:titlu||null,link:link||null,data:azi()};
    scrieCheie(CHEI.global,g);}
  var api={
    CHEI:CHEI,
    citesteCheie:citesteCheie,
    scrieCheie:scrieCheie,
    getProgress:function(clasa){var st=incarca(clasa);st.progres=calculeazaProgres(st,clasa);return st;},
    setProgress:function(clasa,cheie,valoare){var st=incarca(clasa);
      if(cheie.indexOf("lab:")===0)st.laburi[cheie.slice(4)]=valoare;
      else if(cheie.indexOf("quiz:")===0)st.quizuri[cheie.slice(5)]=valoare;
      st[cheie]=valoare;salveaza(clasa,st);return st;},
    recordQuiz:function(clasa,sapt,scor,total){var st=incarca(clasa);
      st.quizuri[sapt]=total?(scor/total):0;
      noteazaActivitate(clasa,etichetaSaptamana(clasa,sapt),"quiz",(TITLU_CLASA[clasa]||clasa)+" — "+sapt,linkActivitate(clasa,sapt,"quiz"));
      salveaza(clasa,st);},
    recordExercise:function(clasa,sapt,id,corect){var st=incarca(clasa);
      st.exercitii[sapt]=st.exercitii[sapt]||{};st.exercitii[sapt][id]=st.exercitii[sapt][id]===true||!!corect;
      noteazaActivitate(clasa,etichetaSaptamana(clasa,sapt),"exercițiu",(TITLU_CLASA[clasa]||clasa)+" — "+sapt,linkActivitate(clasa,sapt,"exercițiu"));
      salveaza(clasa,st);},
    recordObjective:function(clasa,sapt,idx,bifat){var st=incarca(clasa);
      st.obiective[sapt]=st.obiective[sapt]||{};st.obiective[sapt][idx]=!!bifat;
      noteazaActivitate(clasa,etichetaSaptamana(clasa,sapt),"obiectiv",(TITLU_CLASA[clasa]||clasa)+" — "+sapt,linkActivitate(clasa,sapt,"obiectiv"));
      salveaza(clasa,st);},
    recordLab:function(clasa,id,valoare){var st=incarca(clasa);
      st.laburi[id]=(valoare==null?1:valoare);
      noteazaActivitate(clasa,null,"laborator","Laborator "+id,linkActivitate(clasa,null,"laborator",id));
      salveaza(clasa,st);},
    getGlobalProgress:function(){return incarcaGlobal();},
    ultimaActivitate:function(){return incarcaGlobal().ultimaActivitate||null;},
    exportProgress:function(){var out={version:1,clase:{}};
      ["logica","algebra","analiza","informatica"].forEach(function(c){out.clase[c]=incarca(c);});
      out.global=incarcaGlobal();out.streak=out.global.streak;return JSON.stringify(out,null,2);},
    importProgress:function(json){try{var d=JSON.parse(json);
      if(!validImport(d))return false;
      /* Se scrie doar copia curățată, niciodată obiectul brut din fișier. */
      Object.keys(d.clase||{}).forEach(function(c){if(CHEI[c])scrieCheie(CHEI[c],curataClasa(d.clase[c]));});
      if(d.global)scrieCheie(CHEI.global,curataGlobal(d.global));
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
      var bar=elm.querySelector(".prog>i");if(bar)bar.style.transform="scaleX("+(p/100)+")";
      var txt=elm.querySelector("[data-procent]");if(txt)txt.textContent=p+"%";
    });
  }
  document.addEventListener("DOMContentLoaded",paint);
  window.addEventListener("progres:schimbat",paint);
})();
