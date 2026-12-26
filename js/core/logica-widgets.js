/* Mini-interacțiuni încorporate în paginile de săptămână (atingere, nu tragere). */
(function(){
  "use strict";
  function T(k,v){return window.I18N?I18N.t(k,v):null;}
  function S(k,v,d){var x=T(k,v);return x!=null&&x!==k?x:d;}
  function out(w,txt){var o=w.querySelector(".out");if(o)o.textContent=txt;}
  /* Repornește o animație pe un element prin WAAPI (fără reflow forțat). */
  function replay(el){
    if(!el||!el.animate||matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if(el._a) el._a.cancel();
    el._a=el.animate([{transform:"translateX(.4em)",opacity:.4},{transform:"none",opacity:1}],
      {duration:200,easing:"cubic-bezier(.2,.8,.2,1)"});
  }
  function init(){
    document.querySelectorAll("[data-widget]").forEach(function(w){
      var kind=w.getAttribute("data-widget");
      if(kind==="converter"){
        w.innerHTML='<label>'+S("w.zecimal",null,"Zecimal")+' <input type="number" id="cv-dec" value="193" min="0"></label>'
          +'<p class="out" aria-live="polite"></p>';
        var f=function(){var v=parseInt(w.querySelector("#cv-dec").value||"0",10);
          v=Math.max(0,v||0);
          out(w,S("w.outBinar",{a:v.toString(2),b:v.toString(16).toUpperCase(),c:String(v).split("").map(function(d){return parseInt(d,10).toString(2).padStart(4,"0");}).join(" ")},"binar: "+v.toString(2)+" · hexa: "+v.toString(16).toUpperCase()+" · BCD: "+String(v).split("").map(function(d){return parseInt(d,10).toString(2).padStart(4,"0");}).join(" ")));};
        w.querySelector("#cv-dec").addEventListener("input",function(){ f(); replay(w.querySelector(".out")); }); f();
      }
      if(kind==="truthtable"){
        var rows=[["0","0","0","1"],["0","1","1","0"],["1","0","1","0"],["1","1","0","1"]];
        var t=document.createElement("table");t.className="tt";
        t.innerHTML="<tr><th>A</th><th>B</th><th>A ⊕ B</th><th>A ⊙ B</th></tr>"+rows.map(function(r){return "<tr><td>"+r.join("</td><td>")+"</td></tr>";}).join("");
        w.appendChild(t); w.insertAdjacentHTML("beforeend",'<p class="out">'+S("w.atingeRand",null,"Atinge un rând ca să-l evidențiezi.")+'</p>');
        t.querySelectorAll("tr").forEach(function(tr,i){if(i===0)return;tr.addEventListener("click",function(){t.querySelectorAll("tr").forEach(function(x){x.classList.remove("sel");});tr.classList.add("sel");out(w,S("w.randul",{i:i,a:rows[i-1][0],b:rows[i-1][1],x:rows[i-1][2],n:rows[i-1][3]},"Rândul "+i+": A="+rows[i-1][0]+", B="+rows[i-1][1]+" → XOR="+rows[i-1][2]+", XNOR="+rows[i-1][3]));});});
      }
      if(kind==="kmap"){
        var grid=document.createElement("div");grid.className="bitgrid";
        var cells=[];
        for(var i=0;i<16;i++){var b=document.createElement("button");b.type="button";b.className="bit";b.textContent="0";
          b.addEventListener("click",function(){this.textContent=this.textContent==="0"?"1":"0";this.classList.toggle("on");count();});
          grid.appendChild(b);cells.push(b);}
        w.appendChild(grid); w.insertAdjacentHTML("beforeend",'<p class="out"></p>');
        var count=function(){var n=cells.filter(function(c){return c.textContent==="1";}).length;out(w,S("w.celule",{n:n},n+" celule de 1 — grupează-le în suprafețe de 1, 2, 4 sau 8 celule adiacente."));};
        count();
      }
      if(kind==="dcd"){
        var s=[0,0,0], e=0;
        w.innerHTML='<p>'+S("w.selectiiDcd",null,"Selecții S₂ S₁ S₀ (atinge ca să comuți):")+'</p><div class="bitgrid"></div>'
          +'<p><button type="button" class="btn o" id="dcd-e">'+S("w.enable",{e:0,s:S("w.validat",null,"validat")},"Enable: 0 (validat)")+'</button></p><p class="out"></p>';
        var g=w.querySelector(".bitgrid");
        s.forEach(function(_,i){var b=document.createElement("button");b.type="button";b.className="bit";b.textContent="0";b.setAttribute("aria-label","S"+(2-i)+" = 0");
          b.addEventListener("click",function(){s[i]=1-s[i];b.textContent=s[i];b.setAttribute("aria-label","S"+(2-i)+" = "+s[i]);b.classList.toggle("on",!!s[i]);show();});g.appendChild(b);});
        var show=function(){var cod=s[0]*4+s[1]*2+s[2];
          out(w,e?S("w.toateUnu",null,"Toate ieșirile sunt 1 (blocat de Enable)."):S("w.iesirea",{c:cod},"Ieșirea "+cod+" este 0 (activă), restul sunt 1. Cod de selecție: "+cod+"."));};
        w.querySelector("#dcd-e").addEventListener("click",function(){e=1-e;this.textContent=S("w.enable",{e:e,s:e?S("w.blocat",null,"blocat"):S("w.validat",null,"validat")},"Enable: "+e+" ("+(e?"blocat":"validat")+")");show();});
        show();
      }
      if(kind==="mux"){
        var sel=[0,0], dat=[0,0,1,0];
        w.innerHTML='<p>'+S("w.selectiiMux",null,"Selecții S₁ S₀:")+'</p><div class="bitgrid" id="mx-s"></div><p>'+S("w.dateMux",null,"Intrări de date I₀…I₃ (atinge ca să comuți):")+'</p><div class="bitgrid" id="mx-d"></div><p class="out"></p>';
        var gs=w.querySelector("#mx-s"), gd=w.querySelector("#mx-d");
        sel.forEach(function(_,i){var b=document.createElement("button");b.type="button";b.className="bit";b.textContent="0";b.setAttribute("aria-label","S"+(1-i)+" = 0");
          b.addEventListener("click",function(){sel[i]=1-sel[i];b.textContent=sel[i];b.setAttribute("aria-label","S"+(1-i)+" = "+sel[i]);b.classList.toggle("on",!!sel[i]);show();});gs.appendChild(b);});
        dat.forEach(function(_,i){var b=document.createElement("button");b.type="button";b.className="bit";b.textContent=dat[i];if(dat[i])b.classList.add("on");b.setAttribute("aria-label","I"+i+" = "+dat[i]);
          b.addEventListener("click",function(){dat[i]=1-dat[i];b.textContent=dat[i];b.setAttribute("aria-label","I"+i+" = "+dat[i]);b.classList.toggle("on",!!dat[i]);show();});gd.appendChild(b);});
        var show=function(){var k=sel[0]*2+sel[1];out(w,S("w.selectia",{k:k,v:dat[k]},"Selecția "+k+" → Y = I"+k+" = "+dat[k]+"."));};
        show();
      }
      if(kind==="ff"){
        /* Grafic populat de la încărcare: 4 tacte deja desenate. hist ține
           valorile Q; histCk marchează care sloturi sunt tacte de ceas (1)
           și care sunt evenimente CLR (0, fără puls și fără etichetă).
           CLR adaugă un eveniment pe cronologie în loc să șteargă istoricul. */
        var qv=0, j=1, k=1, hist=[0,1,0,1,0], histCk=[0,1,1,1,1], ticks=4;
        var X0=40, ST=40, grid="";
        for(var g=0;g<=12;g++) grid+="M"+(X0+g*ST)+",14 V174 ";
        w.innerHTML='<p>'+S("w.ffText",null,"Bistabil JK, J = K = 1. Apasă „Tact de ceas” ca să basculezi.")+'</p>'
          +'<div class="btnrow"><button type="button" class="btn" id="ff-ck">'+S("w.tact",null,"Tact de ceas ↑")+'</button>'
          +'<button type="button" class="btn o" id="ff-clr">'+S("w.clr",null,"CLR = 0 (șterge)")+'</button></div>'
          +'<svg class="fig-svg ff-graph" viewBox="0 0 560 190" role="img" aria-hidden="true">'
          +'<path class="ff-grid" d="'+grid+'"/>'
          +'<text x="10" y="54" class="fig-h">CLK</text><text x="10" y="114" class="fig-h">Q</text><text x="10" y="174" class="fig-h">Q̄</text>'
          +'<path class="fig-wave ff-clk" d=""/><path class="fig-wave ff-q" d=""/><path class="fig-wave ff-qb" d=""/>'
          +'<g class="ff-ticks"></g></svg><p class="out"></p>';
        /* Grafic în trepte: Q și Q̄ pe tacte; cu J = K = 1, Q basculează la fiecare tact. */
        function stepD(vs,yLo,yHi){
          var d="M"+X0+","+(vs[0]?yHi:yLo);
          for(var i=0;i<vs.length-1;i++){
            var x=X0+(i+1)*ST;
            d+=" L"+x+","+(vs[i]?yHi:yLo)+" L"+x+","+(vs[i+1]?yHi:yLo);
          }
          return d+" L"+(X0+vs.length*ST)+","+(vs[vs.length-1]?yHi:yLo);
        }
        function draw(){
          var vs=hist.slice(-13), cks=histCk.slice(-13), n=vs.length-1;
          var clk="M"+X0+",50 L"+(X0+ST)+",50";
          for(var t=0;t<n;t++){
            var x=X0+(t+1)*ST;
            clk+=cks[t+1] ? " L"+x+",50 L"+x+",24 L"+(x+ST/2)+",24 L"+(x+ST/2)+",50 L"+(x+ST)+",50" : " L"+(x+ST)+",50";
          }
          w.querySelector(".ff-clk").setAttribute("d",clk);
          w.querySelector(".ff-q").setAttribute("d",stepD(vs,110,84));
          w.querySelector(".ff-qb").setAttribute("d",stepD(vs.map(function(v){return 1-v;}),170,144));
          var inWin=0, u, lab="";
          for(u=0;u<cks.length;u++) if(cks[u]) inWin++;
          var tn=ticks-inWin;
          for(u=0;u<n;u++){ if(cks[u+1]){ tn++; lab+='<text x="'+(X0+(u+1)*ST)+'" y="188" class="fig-w">'+tn+'</text>'; } }
          w.querySelector(".ff-ticks").innerHTML=lab;
        }
        var show=function(){out(w,S("w.q",{q:qv,n:1-qv},"Q = "+qv+" · Q̄ = "+(1-qv)));draw();};
        var push=function(v,ck){ hist.push(v); histCk.push(ck);
          if(hist.length>13){ hist.shift(); histCk.shift(); } };
        w.querySelector("#ff-ck").addEventListener("click",function(){qv=1-qv;push(qv,1);ticks++;show();});
        w.querySelector("#ff-clr").addEventListener("click",function(){qv=0;push(0,0);show();});
        show();
      }
      if(kind==="counter"){
        var v=0;
        w.innerHTML='<p>'+S("w.counterText",null,"Numărător binar pe 4 biți (asincron, pas cu pas):")+'</p>'
          +'<div class="btnrow"><button type="button" class="btn" id="ct-step">'+S("w.tactPlus",null,"Tact +1")+'</button><button type="button" class="btn o" id="ct-rst">'+S("w.reset",null,"Reset")+'</button></div><p class="out"></p>';
        var show=function(){out(w,S("w.starea",{b:v.toString(2).padStart(4,"0"),v:v},"Starea: "+v.toString(2).padStart(4,"0")+" = "+v+" (Q₃Q₂Q₁Q₀)"));};
        w.querySelector("#ct-step").addEventListener("click",function(){v=(v+1)%16;show();});
        w.querySelector("#ct-rst").addEventListener("click",function(){v=0;show();});
        show();
      }
      if(kind==="shift"){
        var bits=[0,1,0,1];
        w.innerHTML='<p>'+S("w.shiftText",null,"Registru de deplasare pe 4 biți, spre dreapta; intrarea serială e 1.")+'</p>'
          +'<div class="btnrow"><button type="button" class="btn" id="sh-step">'+S("w.tactDepl",null,"Tact (deplasează)")+'</button><button type="button" class="btn o" id="sh-rst">'+S("w.resetShift",null,"Reset (0101)")+'</button></div><p class="out"></p>';
        var show=function(){out(w,S("w.continut",{b:bits.join("")},"Conținut: "+bits.join("")+" — bitul din dreapta iese, 1 intră la stânga."));};
        w.querySelector("#sh-step").addEventListener("click",function(){bits.pop();bits.unshift(1);show();});
        w.querySelector("#sh-rst").addEventListener("click",function(){bits=[0,1,0,1];show();});
        show();
      }
      if(kind==="fsm"){
        var st=0, x=0;
        w.innerHTML='<p>'+S("w.fsmText",null,"Automat Moore: numărător Gray pe 2 biți. x = 0 numără înainte, x = 1 înapoi.")+'</p>'
          +'<div class="btnrow"><button type="button" class="btn o" id="fsm-x">x = 0</button><button type="button" class="btn" id="fsm-step">'+S("w.tactFsm",null,"Tact")+'</button></div><p class="out"></p>';
        var gray=[0,1,3,2];
        var show=function(){out(w,S("w.stareaFsm",{b:gray[st].toString(2).padStart(2,"0"),z:st===0?"10":st===3?"01":"00"},"Starea: "+gray[st].toString(2).padStart(2,"0")+" (Q₁Q₀) · Z₁Z₀ = "+(st===0?"10":st===3?"01":"00")));};
        w.querySelector("#fsm-x").addEventListener("click",function(){x=1-x;this.textContent="x = "+x;});
        w.querySelector("#fsm-step").addEventListener("click",function(){
          if(x===0){if(st<3)st++;} else {if(st>0)st--;}
          show();});
        show();
      }
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init); else init();
})();
