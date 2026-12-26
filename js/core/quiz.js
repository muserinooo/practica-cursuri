/* Randează panourile Exerciții și Quiz dintr-un fișier data/intrebari/sN.json. */
(function(){
  "use strict";
  function T(k,v){return window.I18N?I18N.t(k,v):null;}
  function S(k,v,d){var x=T(k,v);return x!=null&&x!==k?x:d;}
  function el(html){var d=document.createElement("div");d.innerHTML=html.trim();return d.firstChild;}
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.random()*(i+1)|0,t=a[i];a[i]=a[j];a[j]=t;}return a;}
  function tipLabel(t){return S("q.tip."+t,null,{mcq:"grilă",multi:"grilă multiplă",truefalse:"adevărat / fals",numeric:"numeric",text:"răspuns deschis",short:"răspuns scurt",ordering:"ordonare",match:"potrivire",calc:"calcul"}[t]||t);}
  function inputFor(q,ns){
    var t=q.tip;
    if(t==="mcq"){
      return '<div class="opts" role="radiogroup">'+shuffle(q.optiuni).map(function(o,i){
        return '<label><input type="radio" name="'+ns+'" value="'+esc(o)+'"> '+esc(o)+'</label>';}).join("")+'</div>';
    }
    if(t==="multi"){
      return '<div class="opts">'+shuffle(q.optiuni).map(function(o){
        return '<label><input type="checkbox" name="'+ns+'" value="'+esc(o)+'"> '+esc(o)+'</label>';}).join("")+'</div>';
    }
    if(t==="truefalse"){
      return '<div class="btnrow" role="group"><button type="button" class="optbtn tf" data-v="true" aria-pressed="false">'+S("q.adevarat",null,"Adevărat")+'</button>'
        +'<button type="button" class="optbtn tf" data-v="false" aria-pressed="false">'+S("q.fals",null,"Fals")+'</button></div>';
    }
    if(t==="numeric"||t==="calc"){
      return '<input type="text" inputmode="decimal" name="'+ns+'" placeholder="'+S("q.scrieNumar",null,"Scrie numărul…")+'" autocomplete="off">';
    }
    if(t==="ordering"){
      var items; do{items=shuffle(q.optiuni);}while(items.join()===q.raspuns.join());
      return '<ol class="ord" data-ns="'+ns+'">'+items.map(function(o,i){
        return '<li data-v="'+esc(o)+'">'+esc(o)
          +' <button type="button" class="optbtn mv" data-d="-1" aria-label="'+S("q.sus",null,"Mută în sus")+'">↑</button>'
          +' <button type="button" class="optbtn mv" data-d="1" aria-label="'+S("q.jos",null,"Mută în jos")+'">↓</button></li>';}).join("")+'</ol>'
        +'<p class="sub">'+S("q.ordoneaza",null,"Apasă ↑ / ↓ ca să pui pașii în ordine (atingere, nu tragere).")+'</p>';
    }
    if(t==="match"){
      var stanga=q.perechi.map(function(p){return p[0];});
      var dreapta=shuffle(q.perechi.map(function(p){return p[1];}));
      return '<div class="match" data-ns="'+ns+'"><p class="sub">'+S("q.potriveste",null,"Atinge un termen din stânga, apoi perechea lui din dreapta.")+'</p>'
        +'<div class="opts">'+stanga.map(function(s){return '<button type="button" class="optbtn ml" data-v="'+esc(s)+'" aria-pressed="false">'+esc(s)+'</button>';}).join("")+'</div>'
        +'<div class="opts">'+dreapta.map(function(s){return '<button type="button" class="optbtn mr" data-v="'+esc(s)+'">'+esc(s)+'</button>';}).join("")+'</div>'
        +'<p class="out"></p></div>';
    }
    if(t==="short"){return '<input type="text" name="'+ns+'" placeholder="'+S("q.scrieScurt",null,"Răspuns scurt…")+'" autocomplete="off">';}
    return '<textarea name="'+ns+'" rows="2" placeholder="'+S("q.scrieRaspuns",null,"Scrie răspunsul…")+'"></textarea>';
  }
  function readAnswer(box,q,ns){
    var t=q.tip;
    if(t==="mcq"){var r=box.querySelector('input[name="'+ns+'"]:checked');return r?r.value:"";}
    if(t==="multi"){return Array.from(box.querySelectorAll('input[name="'+ns+'"]:checked')).map(function(i){return i.value;});}
    if(t==="truefalse"){var b=box.querySelector(".tf.on");return b?b.getAttribute("data-v")==="true":null;}
    if(t==="ordering"){return Array.from(box.querySelectorAll(".ord li")).map(function(li){return li.getAttribute("data-v");});}
    if(t==="match"){var out={};box.querySelectorAll(".match .mr").forEach(function(btn){var k=btn.getAttribute("data-pair");if(k)out[k]=btn.getAttribute("data-v");});return out;}
    var inp=box.querySelector('[name="'+ns+'"]');return inp?inp.value:"";
  }
  function raspunsText(q){
    if(q.tip==="truefalse")return q.raspuns?S("q.adevarat",null,"Adevărat"):S("q.fals",null,"Fals");
    if(q.tip==="ordering")return q.raspuns.map(function(s,i){return (i+1)+". "+s;}).join("<br>");
    if(q.tip==="match")return Object.keys(q.raspuns).map(function(k){return esc(k)+" → "+esc(q.raspuns[k]);}).join("<br>");
    if(q.tip==="multi")return q.raspuns.join("; ");
    return esc(String(q.raspuns));
  }
  function wireBox(box,q,clasa,sapt,ns){
    box.querySelectorAll(".tf").forEach(function(b){b.addEventListener("click",function(){box.querySelectorAll(".tf").forEach(function(x){x.classList.remove("on");x.setAttribute("aria-pressed","false");});b.classList.add("on");b.setAttribute("aria-pressed","true");});});
    box.querySelectorAll(".mv").forEach(function(b){b.addEventListener("click",function(){var li=b.closest("li"),ol=li.parentNode;var d=+b.getAttribute("data-d");if(d<0&&li.previousElementSibling)ol.insertBefore(li,li.previousElementSibling);if(d>0&&li.nextElementSibling)ol.insertBefore(li.nextElementSibling,li);});});
    var sel=null;
    box.querySelectorAll(".ml").forEach(function(b){b.addEventListener("click",function(){box.querySelectorAll(".ml").forEach(function(x){x.classList.remove("on");x.setAttribute("aria-pressed","false");});b.classList.add("on");b.setAttribute("aria-pressed","true");sel=b.getAttribute("data-v");});});
    box.querySelectorAll(".mr").forEach(function(b){b.addEventListener("click",function(){if(!sel)return;b.setAttribute("data-pair",sel);box.querySelectorAll(".ml").forEach(function(x){x.classList.remove("on");x.setAttribute("aria-pressed","false");});var out=box.querySelector(".match .out");out.textContent=sel+" → "+b.getAttribute("data-v");sel=null;});});
    var fb=box.querySelector(".fb"), expl=box.querySelector(".expl"), rasp=box.querySelector(".rasp");
    box.querySelector(".verifica").addEventListener("click",function(){
      var val=readAnswer(box,q,ns);
      if(q.tip==="truefalse"&&val===null){fb.textContent=S("q.alegeTF",null,"Alege Adevărat sau Fals.");fb.className="fb";return;}
      if(val===""||(Array.isArray(val)&&!val.length)){fb.textContent=document.documentElement.lang==="en"?"Write or pick an answer first.":"Scrie sau alege un răspuns.";fb.className="fb";return;}
      var r=AnswerChecker.check(q,val);
      if(r.corect){fb.textContent=S("q.corect",null,"Corect ✓");fb.className="fb good";AnswerChecker.record(clasa,sapt,q.id,true);}
      else if(r.auto==="incert"){
        fb.textContent=S("q.incert",null,"Nu pot verifica automat acest răspuns — compară-l cu răspunsul de mai jos și marchează singur.");
        fb.className="fb";rasp.hidden=false;expl.hidden=false;
        var row=box.querySelector(".selfmark");row.hidden=false;return;
      } else {fb.textContent=S("q.gresit",null,"Nu e corect. Încearcă din nou sau arată răspunsul.");fb.className="fb bad";AnswerChecker.record(clasa,sapt,q.id,false);}
      if(window.Progress)window.dispatchEvent(new CustomEvent("progres:schimbat"));
    });
    box.querySelector(".arata").addEventListener("click",function(){rasp.hidden=false;expl.hidden=false;});
    box.querySelectorAll(".selfmark button").forEach(function(b){b.addEventListener("click",function(){
      var ok=b.getAttribute("data-ok")==="1";AnswerChecker.record(clasa,sapt,q.id,ok);
      fb.textContent=ok?S("q.marcatCorect",null,"Marcat ca și corect ✓"):S("q.marcatGresit",null,"Marcat ca greșit — revino după ce recitești teoria.");
      fb.className="fb "+(ok?"good":"bad");box.querySelector(".selfmark").hidden=true;
      if(window.Progress)window.dispatchEvent(new CustomEvent("progres:schimbat"));
    });});
  }
  function renderQuestion(q,clasa,sapt,ns){
    var box=el('<article class="q" id="'+ns+'-'+q.id+'"><p><span class="tip">'+tipLabel(q.tip)+' · '+q.id+'</span></p>'
      +'<p class="enunt">'+esc(q.intrebare)+'</p>'+inputFor(q,ns)
      +'<div class="btnrow"><button type="button" class="btn verifica">'+S("q.verifica",null,"Verifică")+'</button>'
      +'<button type="button" class="btn o arata">'+S("q.arata",null,"Arată răspunsul")+'</button></div>'
      +'<p class="fb" aria-live="polite"></p>'
      +'<p class="rasp" hidden><strong>'+S("q.raspuns",null,"Răspuns:")+'</strong> '+raspunsText(q)+'</p>'
      +'<div class="expl" hidden><strong>'+S("q.deCe",null,"De ce:")+'</strong> '+esc(q.explicatie)+'</div>'
      +'<div class="btnrow selfmark" hidden><span>'+S("q.tiAiesit",null,"Ți-a ieșit?")+'</span>'
      +'<button type="button" class="btn o" data-ok="1">'+S("q.da",null,"Da, e corect")+'</button>'
      +'<button type="button" class="btn o" data-ok="0">'+S("q.nu",null,"Nu, greșit")+'</button></div></article>');
    wireBox(box,q,clasa,sapt,ns);
    return box;
  }
  function init(){
    var ex=document.querySelector("[data-intrebari]");
    if(!ex)return;
    var url=ex.getAttribute("data-intrebari"), clasa=ex.getAttribute("data-clasa")||"logica",
        sapt=ex.getAttribute("data-saptamana");
    var load=el('<div class="skeleton" role="status" aria-label="Loading"><i></i><i></i><i></i></div>');
    ex.appendChild(load);
    fetch(url).then(function(r){ if(!r.ok) throw new Error("HTTP "+r.status); return r.json(); }).then(function(d){
      load.remove();
      var qs=d.intrebari||d;
      qs.forEach(function(q,i){ex.appendChild(renderQuestion(q,clasa,sapt,"ex"+i));});
      var quiz=document.getElementById("quiz-box");
      if(quiz){
        var startQuiz=function(){
        var n=Math.min(6,qs.length), idx=qs.map(function(_,i){return i;});
        for(var i=idx.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=idx[i];idx[i]=idx[j];idx[j]=t;}
        var sel=idx.slice(0,n), cur=0, scor=0;
        var intro=el('<div><p>'+S("q.intro",{n:n},"Quiz scurt: "+n+" întrebări din banca săptămânii. Răspunsurile se verifică pe loc.")+'</p>'
          +'<div class="btnrow"><button type="button" class="btn" id="quiz-start">'+S("q.incepe",null,"Începe quizul")+'</button></div></div>');
        quiz.appendChild(intro);
        intro.querySelector("#quiz-start").addEventListener("click",function(){
          intro.remove(); showQ();
        });
        function showQ(){
          if(cur>=sel.length){
            quiz.appendChild(el('<p class="fb good">'+S("q.gata",{a:scor,b:sel.length},"Gata! Scor: "+scor+" / "+sel.length+".")+'</p>'));
            if(window.Progress)Progress.recordQuiz(clasa,sapt,scor,sel.length);
            var again=el('<div class="btnrow"><button type="button" class="btn o">'+S("q.reia",null,"Reia quizul")+'</button></div>');
            again.querySelector("button").addEventListener("click",function(){quiz.innerHTML="";startQuiz();});
            quiz.appendChild(again); return;
          }
          var q=qs[sel[cur]], box=renderQuestion(q,clasa,sapt,"qz"+cur), counted=false;
          var head=el('<p class="sub">'+S("q.intrebarea",{a:cur+1,b:sel.length},"Întrebarea "+(cur+1)+" din "+sel.length)+'</p>');
          var wrap=el('<div></div>'); wrap.appendChild(head); wrap.appendChild(box);
          var next=el('<div class="btnrow"><button type="button" class="btn o" disabled>'+S("q.urmatoarea",null,"Următoarea →")+'</button></div>');
          var nb=next.querySelector("button");
          box.querySelector(".verifica").addEventListener("click",function(){
            var fb=box.querySelector(".fb");
            if(fb.classList.contains("good")){if(!counted){scor++;counted=true;} nb.disabled=false;}
            else if(fb.textContent.indexOf(S("q.incert",null,"Nu pot verifica automat acest răspuns"))===0){nb.disabled=false;}
            else nb.disabled=false;
          });
          box.querySelectorAll(".selfmark button").forEach(function(b){b.addEventListener("click",function(){if(b.getAttribute("data-ok")==="1"&&!counted){scor++;counted=true;} nb.disabled=false;});});
          nb.addEventListener("click",function(){cur++; wrap.remove(); showQ();});
          wrap.appendChild(next); quiz.appendChild(wrap);
        }
        };
        startQuiz();
      }
    }).catch(function(){ load.remove(); ex.appendChild(el('<p>'+S("q.eroare",null,"Nu s-au putut încărca întrebările. Verifică conexiunea și reîncarcă pagina.")+'</p>'));});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init); else init();
})();
