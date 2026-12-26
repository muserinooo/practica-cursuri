/* theory-figs.js — figuri animate în secțiunile de teorie (SVG inline + JS).
   Fiecare <figure class="fig-anim" data-fig="..."> primește un SVG și controale
   (Redă/Pauză/Pas/De la capăt, unde animația e secvențială). Etichetele SVG sunt
   simboluri/cifre (independente de limbă); legenda e în <figcaption> din pagină.
   Cu prefers-reduced-motion se arată direct starea finală, fără animație. */
(function(){
  "use strict";
  var REDUS = (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function T(k,d){ return (window.I18N && I18N.t(k)!==k) ? I18N.t(k) : d; }
  function svg(html, vb, interactiv){ return '<svg class="fig-svg" viewBox="'+vb+'" role="'+(interactiv?"group":"img")+'"'+(interactiv?"":' aria-hidden="true"')+'>'+html+'</svg>'; }
  function ctl(fig, labels){
    var d=document.createElement("div"); d.className="fig-ctl";
    labels.forEach(function(l){
      var b=document.createElement("button"); b.type="button"; b.className="btn o";
      b.textContent=l[0]; b.setAttribute("data-act",l[1]); d.appendChild(b);
    });
    fig.appendChild(d); return d;
  }
  /* Motor de pași: render(i) aplică starea pasului i (0..n). Redă avansează la 1s.
     La ultimul pas se oprește (nu reia de la capăt), iar când figura iese din
     vizor animația se pune pe pauză și se reia la revenire — altfel bucla
     merge la nesfârșit și în afara ecranului. */
  function stepper(fig, n, render){
    var cur=0, timer=0, due=0, playing=false, visible=false, started=false;
    var bar=ctl(fig, [[T("f.play","Redă"),"play"],[T("f.step","Pas"),"step"],[T("f.reset","De la capăt"),"reset"]]);
    var playBtn=bar.querySelector('[data-act="play"]');
    function arata(i){ cur=Math.max(0,Math.min(n,i)); render(cur); }
    function plan(){
      clearTimeout(timer);
      if(!playing || !visible || document.hidden){ due=0; return; }
      if(!due) due=performance.now()+1000;
      timer=setTimeout(tick, Math.max(0, due-performance.now()));
    }
    function tick(){
      if(cur>=n){ setPlay(false); return; }
      arata(cur+1);
      due+=1000; if(due<performance.now()) due=performance.now()+1000;
      plan();
    }
    function setPlay(p){
      playing=p; started=true; due=0;
      if(p && cur>=n) arata(0);
      playBtn.textContent=p?T("f.pause","Pauză"):T("f.play","Redă");
      plan();
    }
    bar.addEventListener("click",function(e){
      var b=e.target.closest("button"); if(!b) return;
      var a=b.getAttribute("data-act");
      if(a==="play") setPlay(!playing);
      else { setPlay(false); arata(a==="reset" ? 0 : (cur>=n?0:cur+1)); }
    });
    if(REDUS){ for(var k=0;k<=n;k++) arata(k); started=true; } else arata(0);
    if("IntersectionObserver" in window){
      new IntersectionObserver(function(en){
        visible=en[en.length-1].isIntersecting;
        if(visible && !started) setPlay(true); else plan();
      },{threshold:.4}).observe(fig);
    } else visible=true;
    document.addEventListener("visibilitychange", plan);
  }
  /* --- ajutoare de desen --- */
  function andPath(x,y,w,h){ return "M"+x+","+y+" H"+(x+w-h/2)+" A"+(h/2)+","+(h/2)+" 0 0 1 "+(x+w-h/2)+","+(y+h)+" H"+x+" Z"; }
  function orPath(x,y,w,h){ return "M"+x+","+y+" Q"+(x+w*.55)+","+(y+h/2)+" "+x+","+(y+h)+" Q"+(x+w*.5)+","+(y+h*.72)+" "+(x+w)+","+(y+h/2)+" Q"+(x+w*.5)+","+(y+h*.28)+" "+x+","+y+" Z"; }
  function wire(x1,y1,x2,y2,cls){ return '<path class="'+(cls||"fig-wire")+'" d="M'+x1+','+y1+' L'+x2+','+y2+'"/>'; }
  /* Bit comutabil: grup <g> cu cerc + text (textul se schimbă prin .fig-bit-t).
     Biții pe care se poate apăsa (clasa btn-*) sunt focusabili și au rol de buton. */
  function dot(x,y,r,cls,val){
    var acc = cls.indexOf("btn-")>=0 ? ' tabindex="0" role="button"' : "";
    return '<g class="'+cls+'"'+acc+'><circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="fig-bit"/><text x="'+x+'" y="'+(y+4)+'" class="fig-bit-t">'+(val==null?"":val)+'</text></g>';
  }
  /* Enter/Space pe un bit focusabil din SVG = click pe el. */
  function tasteBit(fig){
    fig.querySelectorAll(".fig-bitbtn[tabindex]").forEach(function(b){
      b.addEventListener("keydown", function(e){
        if(e.key==="Enter" || e.key===" "){ e.preventDefault(); b.click(); }
      });
    });
  }
  function bitTxt(x,y,v){ return '<text x="'+x+'" y="'+y+'" class="fig-txt">'+v+'</text>'; }
  function pulse(path,dur){
    var d=dur||"2.2s";
    return '<circle r="4.5" class="fig-pulse" opacity="0">'
     +'<animateMotion dur="'+d+'" repeatCount="indefinite" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines=".4 0 .6 1" path="'+path+'"/>'
     +'<animate attributeName="opacity" dur="'+d+'" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.12;.85;1"/></circle>';
  }

  var FIG = {
    /* S0 — 193 → binar prin împărțiri repetate la 2. */
    bases: function(fig){
      var pasi=[[193,96,1],[96,48,0],[48,24,0],[24,12,0],[12,6,0],[6,3,0],[3,1,1],[1,0,1]];
      var rows=pasi.map(function(p,i){
        var y=18+i*20;
        return '<g class="fig-step" data-i="'+i+'"><text x="10" y="'+(y+5)+'" class="fig-txt">'+p[0]+' ÷ 2 = '+p[1]+'</text>'
          +'<rect x="160" y="'+(y-11)+'" width="86" height="18" rx="2" class="fig-chip"/><text x="203" y="'+(y+5)+'" class="fig-txt fig-chip-t">'+T("f.rest","rest")+' '+p[2]+'</text></g>';
      }).join("");
      var bits=pasi.map(function(p,i){
        var x=470-i*26;
        return '<g class="fig-step" data-i="'+i+'"><rect x="'+(x-11)+'" y="182" width="22" height="22" class="fig-slot"/><text x="'+x+'" y="198" class="fig-txt">'+p[2]+'</text>'
          +'<text x="'+x+'" y="220" class="fig-w">'+(1<<i)+'</text></g>';
      }).join("");
      fig.insertAdjacentHTML("afterbegin", svg(
        '<text x="10" y="10" class="fig-h">193 ÷ 2</text>'+rows
        +'<text x="300" y="10" class="fig-h">'+T("f.resturi","resturile, citite de jos în sus →")+'</text>'
        +'<text x="300" y="178" class="fig-h">11000001₂</text>'+bits, "0 0 560 228"));
      stepper(fig, 8, function(i){
        fig.querySelectorAll(".fig-step").forEach(function(g){
          g.classList.toggle("on", +g.getAttribute("data-i") < i);
        });
      });
    },
    /* S1 — poartă ȘI interactivă, cu tabel de adevăr. */
    gates: function(fig){
      var a=1,b=1;
      fig.insertAdjacentHTML("afterbegin", svg(
        '<text x="20" y="30" class="fig-h">A</text>'+dot(52,26,11,"fig-bitbtn btn-a","1")
        +'<text x="20" y="90" class="fig-h">B</text>'+dot(52,86,11,"fig-bitbtn btn-b","1")
        +wire(63,26,120,26)+wire(63,86,120,86)
        +'<path d="'+andPath(120,10,64,102)+'" class="fig-gate"/>'
        +'<text x="152" y="70" class="fig-gate-t">AND</text>'
        +wire(184,61,250,61)
        +'<text x="258" y="70" class="fig-h">Y</text>'+dot(288,61,11,"fig-bitbtn out-y","1")
        +'<text x="330" y="30" class="fig-h">A B | Y</text>'
        +'<text x="330" y="55" class="fig-row" data-r="0">0 0 | 0</text>'
        +'<text x="330" y="80" class="fig-row" data-r="1">0 1 | 0</text>'
        +'<text x="330" y="105" class="fig-row" data-r="2">1 0 | 0</text>'
        +'<text x="330" y="130" class="fig-row" data-r="3">1 1 | 1</text>'
        +pulse("M63,26 L120,26 L184,61 L250,61","2s")
        , "0 0 560 150", true));
      function show(){
        var y=a&&b?1:0;
        fig.querySelector(".btn-a .fig-bit-t").textContent=a;
        fig.querySelector(".btn-b .fig-bit-t").textContent=b;
        fig.querySelector(".out-y .fig-bit-t").textContent=y;
        fig.querySelector(".out-y").classList.toggle("on",!!y);
        fig.querySelectorAll(".fig-row").forEach(function(r){
          r.classList.toggle("on", +r.getAttribute("data-r")===(a*2+b));
        });
      }
      fig.querySelector(".btn-a").addEventListener("click",function(){a=1-a;show();});
      fig.querySelector(".btn-b").addEventListener("click",function(){b=1-b;show();});
      tasteBit(fig);
      show();
    },
    /* S2 — hartă Karnaugh 4×4, grup de 4 celule (AB=01 → ā·b). */
    kmap: function(fig){
      var ones=[[1,0],[1,1],[1,2],[1,3]];
      var cells="";
      for(var r=0;r<4;r++) for(var c=0;c<4;c++){
        var x=90+c*64, y=34+r*40, on=ones.some(function(o){return o[0]===r&&o[1]===c;});
        cells+='<rect x="'+x+'" y="'+y+'" width="60" height="36" class="fig-cell'+(on?" one":"")+'"/>'
          +'<text x="'+(x+30)+'" y="'+(y+24)+'" class="fig-txt">'+(on?"1":"0")+'</text>';
      }
      var cols=["00","01","11","10"], rows2=["00","01","11","10"];
      var head=cols.map(function(v,i){return '<text x="'+(120+i*64)+'" y="24" class="fig-h">'+v+'</text>';}).join("")
        +rows2.map(function(v,i){return '<text x="70" y="'+(58+i*40)+'" class="fig-h">'+v+'</text>';}).join("");
      fig.insertAdjacentHTML("afterbegin", svg(
        '<text x="90" y="10" class="fig-h">CD →</text><text x="10" y="100" class="fig-h">AB ↓</text>'
        +head+cells
        +'<rect x="88" y="72" width="264" height="40" class="fig-group" data-g="1"/>'
        +'<text x="380" y="100" class="fig-h fig-term" data-g="1">→ ā·b</text>'
        , "0 0 560 210"));
      stepper(fig, 5, function(i){
        fig.querySelectorAll(".fig-cell.one").forEach(function(c,j){
          c.classList.toggle("on", j<i);
        });
        fig.querySelector('[data-g="1"].fig-group').classList.toggle("on", i>=5);
        fig.querySelector('[data-g="1"].fig-term').classList.toggle("on", i>=5);
      });
    },
    /* S3 — F = a·b + c: mixt vs numai NAND (3 porți NAND). */
    nand: function(fig){
      var h='<text x="10" y="16" class="fig-h">F = a·b + c — mixt</text>'
        +'<text x="300" y="16" class="fig-h">F = a·b + c — numai NAND</text>'
        /* mixt: AND (a,b) → OR cu c */
        +'<path d="'+andPath(70,30,52,44)+'" class="fig-gate"/><text x="84" y="58" class="fig-gate-t">AND</text>'
        +wire(20,42,70,42)+wire(20,62,70,62)
        +'<path d="M122,52 L136,52 L136,72 L150,72" class="fig-wire"/>'
        +'<path d="'+orPath(150,60,52,44)+'" class="fig-gate"/><text x="164" y="88" class="fig-gate-t">OR</text>'
        +wire(20,92,150,92)+wire(202,82,250,82)
        +bitTxt(14,46,"a")+bitTxt(14,66,"b")+bitTxt(14,96,"c")+bitTxt(258,86,"F")
        +pulse("M20,42 L70,42 L122,52 L136,52 L136,72 L150,72 L202,82 L250,82","2.4s")
        /* NAND: N1=a NAND b, N2=c NAND c, N3=N1 NAND N2 */
        +'<path d="'+andPath(360,28,52,40)+'" class="fig-gate"/><circle cx="417" cy="48" r="5" class="fig-bubble"/><text x="374" y="52" class="fig-gate-t">NAND</text>'
        +'<path d="'+andPath(360,88,52,40)+'" class="fig-gate"/><circle cx="417" cy="108" r="5" class="fig-bubble"/><text x="374" y="112" class="fig-gate-t">NAND</text>'
        +'<path d="'+andPath(470,58,52,40)+'" class="fig-gate"/><circle cx="527" cy="78" r="5" class="fig-bubble"/><text x="484" y="82" class="fig-gate-t">NAND</text>'
        +wire(310,40,360,40)+wire(310,56,360,56)
        +'<path d="M310,108 L340,108 L340,100 L360,100 M340,108 L340,116 L360,116" class="fig-wire"/>'
        +'<circle cx="340" cy="108" r="3" class="fig-junc"/>'
        +'<path d="M422,48 L470,70" class="fig-wire"/><path d="M422,108 L470,86" class="fig-wire"/>'
        +wire(532,78,552,78)
        +bitTxt(304,44,"a")+bitTxt(304,60,"b")+bitTxt(304,112,"c")+bitTxt(552,82,"F")
        +pulse("M310,40 L360,40 L422,48 L470,70 L532,78 L552,78","2.4s");
      fig.insertAdjacentHTML("afterbegin", svg(h, "0 0 560 150"));
    },
    /* S4 — decodificator 3:8 interactiv. */
    decoder: function(fig){
      var sel=[1,0,1];
      var outs=""; for(var i=0;i<8;i++){ var y=24+i*20;
        outs+='<path class="fig-wire" d="M180,'+y+' L300,'+y+'"/>'
          +'<text x="306" y="'+(y+4)+'" class="fig-txt" data-y="'+i+'">Y'+i+' = 1</text>'
          +dot(180,y,5,"fig-bitbtn out-dot"); }
      fig.insertAdjacentHTML("afterbegin", svg(
        '<text x="20" y="24" class="fig-h">S₂</text>'+dot(52,20,11,"fig-bitbtn btn-s0","1")
        +'<text x="20" y="64" class="fig-h">S₁</text>'+dot(52,60,11,"fig-bitbtn btn-s1","0")
        +'<text x="20" y="104" class="fig-h">S₀</text>'+dot(52,100,11,"fig-bitbtn btn-s2","1")
        +wire(63,20,110,20)+wire(63,60,110,60)+wire(63,100,110,100)
        +'<rect x="110" y="10" width="70" height="180" class="fig-block"/><text x="145" y="90" class="fig-gate-t">DCD</text><text x="145" y="108" class="fig-gate-t">3:8</text>'
        +outs, "0 0 560 210", true));
      function show(){
        var cod=sel[0]*4+sel[1]*2+sel[2];
        fig.querySelector(".btn-s0 .fig-bit-t").textContent=sel[0];
        fig.querySelector(".btn-s1 .fig-bit-t").textContent=sel[1];
        fig.querySelector(".btn-s2 .fig-bit-t").textContent=sel[2];
        fig.querySelectorAll("[data-y]").forEach(function(t){
          var i=+t.getAttribute("data-y");
          t.textContent="Y"+i+" = "+(i===cod?"0 ★":"1");
          t.classList.toggle("on", i===cod);
        });
        fig.querySelectorAll(".out-dot").forEach(function(d,i){ d.classList.toggle("on", i===cod); });
      }
      ["btn-s0","btn-s1","btn-s2"].forEach(function(c,i){
        fig.querySelector("."+c).addEventListener("click",function(){sel[i]=1-sel[i];show();});
      });
      tasteBit(fig);
      show();
    },
    /* S5 — multiplexor 4:1: selecția alege intrarea. */
    mux: function(fig){
      var dat=[1,0,1,0], cur=0;
      var ins=""; dat.forEach(function(v,i){ var y=30+i*34;
        ins+='<text x="14" y="'+(y+5)+'" class="fig-txt">I'+i+'</text>'+dot(52,y,9,"fig-bitbtn in-d"+i,v)
          +'<path class="fig-wire" data-w="'+i+'" d="M61,'+y+' L150,'+(60+i*8)+'"/>'; });
      fig.insertAdjacentHTML("afterbegin", svg(
        ins
        +'<path d="M150,30 L250,30 L230,170 L150,170 Z" class="fig-block"/>'
        +'<text x="200" y="105" class="fig-gate-t">MUX</text><text x="200" y="122" class="fig-gate-t">4:1</text>'
        +'<text x="150" y="200" class="fig-h">S₁ S₀</text>'+dot(210,196,9,"fig-bitbtn sel-s1","0")+dot(240,196,9,"fig-bitbtn sel-s0","0")
        +wire(210,196,210,170)+wire(240,196,230,170)
        +wire(230,100,300,100)
        +'<text x="306" y="106" class="fig-h">Y</text>'+dot(336,100,11,"fig-bitbtn out-y","1")
        , "0 0 560 220"));
      stepper(fig, 3, function(i){
        cur=i;
        var s1=(cur>>1)&1, s0=cur&1;
        fig.querySelector(".sel-s1 .fig-bit-t").textContent=s1;
        fig.querySelector(".sel-s0 .fig-bit-t").textContent=s0;
        fig.querySelector(".out-y .fig-bit-t").textContent=dat[cur];
        fig.querySelector(".out-y").classList.toggle("on", !!dat[cur]);
        fig.querySelectorAll("[data-w]").forEach(function(w){
          w.classList.toggle("on", +w.getAttribute("data-w")===cur);
        });
        fig.querySelectorAll("[class*='in-d']").forEach(function(d,j){
          d.classList.toggle("on", j===cur);
        });
      });
    },
    /* S6 — bistabil D: Q copiază D la frontul de ceas. */
    ff: function(fig){
      var dSeq=[0,1,1,0];
      var clk="M20,180 L60,180 L60,150 L100,150 L100,180 L140,180 L140,150 L180,150 L180,180 L220,180 L220,150 L260,150 L260,180 L300,180 L300,150 L340,150 L340,180 L380,180";
      var dPath="M20,235 L100,235 L100,205 L260,205 L260,235 L380,235";
      var qSegs=[
        "M20,290 L60,290",
        "M60,290 L140,290",
        "M140,290 L140,260 L220,260",
        "M220,260 L300,260",
        "M300,260 L300,290 L380,290"];
      fig.insertAdjacentHTML("afterbegin", svg(
        '<rect x="140" y="20" width="90" height="80" class="fig-block"/><text x="185" y="55" class="fig-gate-t">D</text><text x="185" y="78" class="fig-gate-t">FF</text>'
        +'<text x="10" y="48" class="fig-txt">D</text>'+dot(50,44,8,"fig-bitbtn ff-d","0")+wire(58,44,140,44)
        +'<text x="10" y="88" class="fig-txt">CLK</text>'+wire(20,84,140,84)
        +wire(230,60,290,60)+'<text x="296" y="64" class="fig-h">Q</text>'+dot(326,60,9,"fig-bitbtn ff-q","0")
        +'<text x="10" y="150" class="fig-h">CLK</text><path d="'+clk+'" class="fig-wave"/>'
        +'<text x="10" y="210" class="fig-h">D</text><path d="'+dPath+'" class="fig-wave"/>'
        +'<text x="10" y="268" class="fig-h">Q</text>'
        +qSegs.map(function(p,i){return '<path d="'+p+'" class="fig-wave fig-qseg" data-i="'+i+'"/>';}).join("")
        , "0 0 560 310"));
      stepper(fig, 4, function(i){
        fig.querySelector(".ff-d .fig-bit-t").textContent=dSeq[Math.min(i,3)];
        fig.querySelector(".ff-q .fig-bit-t").textContent=i===0?0:dSeq[i-1];
        fig.querySelectorAll(".fig-qseg").forEach(function(s){
          s.classList.toggle("on", +s.getAttribute("data-i") <= i);
        });
      });
    },
    /* S7/S8 — numărător pe 4 biți; async = cascadă, sync = ceas comun. */
    counter: function(async){
      return function(fig){
        var v=0;
        var boxes="";
        for(var i=0;i<4;i++){ var x=60+i*120;
          boxes+='<rect x="'+x+'" y="30" width="90" height="60" class="fig-block" data-box="'+i+'"/>'
            +'<text x="'+(x+45)+'" y="58" class="fig-gate-t">JK</text>'
            +'<text x="'+(x+45)+'" y="80" class="fig-txt" data-q="'+i+'">Q'+i+' = 0</text>'
            +'<text x="'+(x+45)+'" y="112" class="fig-h">bit '+i+'</text>';
        }
        var clkLine = async
          ? '<path class="fig-wire" d="M30,60 L60,60"/><path class="fig-wire" d="M150,60 L180,60"/><path class="fig-wire" d="M270,60 L300,60"/><path class="fig-wire" d="M390,60 L420,60"/>'
          : '<path class="fig-wire" d="M30,150 L30,60 L60,60"/><path class="fig-wire" d="M30,150 L150,150 L150,90 L180,90"/><path class="fig-wire" d="M30,150 L270,150 L270,90 L300,90"/><path class="fig-wire" d="M30,150 L390,150 L390,90 L420,90"/>'
            +'<text x="10" y="150" class="fig-h">CLK</text>';
        fig.insertAdjacentHTML("afterbegin", svg(
          clkLine+boxes
          +'<text x="60" y="140" class="fig-h fig-count">0 = 0000</text>'
          , "0 0 560 170"));
        function show(){
          var b=v.toString(2).padStart(4,"0");
          fig.querySelector(".fig-count").textContent=v+" = "+b;
          fig.querySelectorAll("[data-q]").forEach(function(t){
            var bit=+t.getAttribute("data-q");
            t.textContent="Q"+bit+" = "+b[3-bit];
          });
        }
        var timers=[];
        stepper(fig, 8, function(i){
          timers.forEach(clearTimeout); timers=[];
          var prev=v, changed=[];
          for(var k=0;k<4;k++) if(((prev>>k)&1)!==((i>>k)&1)) changed.push(k);
          fig.querySelectorAll("[data-box]").forEach(function(r){ r.classList.remove("on"); });
          function later(fn,ms){ timers.push(setTimeout(fn,ms)); }
          function flash(k){
            var r=fig.querySelector('[data-box="'+k+'"]');
            if(r){ r.classList.add("on"); later(function(){ r.classList.remove("on"); },300); }
          }
          if(REDUS){ v=i; show(); return; }
          if(async && i===prev+1){              // ripple only when counting forward
            v=prev;
            changed.forEach(function(k,j){ later(function(){ v^=(1<<k); show(); flash(k); }, j*180); });
          } else { v=i; show(); changed.forEach(flash); }
        });
      };
    },
    /* S9 — registru de deplasare spre dreapta, intrare serială 1. */
    shift: function(fig){
      var bits=[0,1,0,1];
      var cells="";
      for(var i=0;i<4;i++){ var x=110+i*90;
        cells+='<rect x="'+x+'" y="40" width="70" height="56" class="fig-block"/>'
          +'<text x="'+(x+35)+'" y="76" class="fig-txt fig-bitv" data-c="'+i+'">'+bits[i]+'</text>';
      }
      fig.insertAdjacentHTML("afterbegin", svg(
        '<text x="20" y="76" class="fig-h">SI = 1</text>'+wire(70,72,110,72)+wire(180,72,200,72)+wire(270,72,290,72)+wire(360,72,380,72)+wire(450,72,500,72)
        +cells
        +'<text x="500" y="76" class="fig-h">out</text>'
        +'<text x="110" y="120" class="fig-h fig-shift-out"></text>'
        , "0 0 560 140"));
      stepper(fig, 4, function(i){
        if(i===0){ bits=[0,1,0,1]; }
        else { var iesit=bits[3]; bits.pop(); bits.unshift(1);
          fig.querySelector(".fig-shift-out").textContent=T("f.shiftOut","a ieșit {v}").replace("{v}",iesit); }
        fig.querySelectorAll(".fig-bitv").forEach(function(t,j){
          t.textContent=bits[j];
          t.classList.toggle("on", j===0 && i>0);
          if(i>0 && !REDUS && t.animate)
            t.animate([{transform:"translateX("+(j?-90:-40)+"px)",opacity:.3},{transform:"none",opacity:1}],
              {duration:300,easing:"cubic-bezier(.2,.8,.2,1)"});
        });
      });
    },
    /* S10 — numărător Gray ca FSM, x comută sensul. */
    fsm: function(fig){
      var st=0, x=0, gray=["00","01","11","10"];
      var pos=[[280,40],[430,110],[280,180],[130,110]];
      var nodes=pos.map(function(p,i){
        return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="30" class="fig-node" data-s="'+i+'"/>'
          +'<text x="'+p[0]+'" y="'+(p[1]+5)+'" class="fig-txt" data-st="'+i+'">'+gray[i]+'</text>';
      }).join("");
      var edges="";
      for(var i=0;i<4;i++){
        var a=pos[i], b=pos[(i+1)%4], c=pos[(i+3)%4];
        edges+='<path class="fig-edge fwd" data-e="'+i+'" d="M'+a[0]+','+a[1]+' L'+b[0]+','+b[1]+'"/>';
        edges+='<path class="fig-edge bwd" data-e="'+i+'" d="M'+a[0]+','+a[1]+' L'+c[0]+','+c[1]+'"/>';
      }
      fig.insertAdjacentHTML("afterbegin", svg(
        edges+nodes
        +'<text x="280" y="118" class="fig-h fig-fsm-x"></text>'
        , "0 0 560 220"));
      var bar=ctl(fig, [[T("f.step","Pas"),"step"],["x = 0 / 1","x"],[T("f.reset","De la capăt"),"reset"]]);
      function show(){
        fig.querySelectorAll(".fig-node").forEach(function(n){
          n.classList.toggle("on", +n.getAttribute("data-s")===st);
        });
        fig.querySelectorAll(".fig-edge").forEach(function(e){
          var i=+e.getAttribute("data-e");
          e.classList.toggle("on", i===st && ((x===0&&e.classList.contains("fwd"))||(x===1&&e.classList.contains("bwd"))));
        });
        fig.querySelector(".fig-fsm-x").textContent="x = "+x+" → "
          +(x===0?T("f.fwd","înainte"):T("f.bwd","înapoi"))+" · "
          +T("f.state","starea {s}").replace("{s}",gray[st]);
      }
      bar.addEventListener("click", function(e){
        var b=e.target.closest("button"); if(!b) return;
        var a=b.getAttribute("data-act");
        if(a==="step"){ st = x===0 ? Math.min(st+1,3) : Math.max(st-1,0); }
        else if(a==="x"){ x=1-x; }
        else if(a==="reset"){ st=0; x=0; }
        show();
      });
      show();
    },
    /* S11 — cei 6 pași ai sintezei unui automat finit. */
    "fsm-synth": function(fig){
      var pasi={
        ro:["Descriere formală","Reducerea stărilor","Asignarea stărilor","Tabel de tranziție și excitații","Ecuații (Karnaugh)","Implementare"],
        en:["Formal description","State reduction","State assignment","Transition and excitation table","Equations (Karnaugh)","Implementation"]};
      var boxes="";
      for(var i=0;i<6;i++){ var x=20+i*90;
        boxes+='<rect x="'+x+'" y="30" width="80" height="56" class="fig-block fig-pipe" data-p="'+i+'"/>'
          +'<text x="'+(x+40)+'" y="64" class="fig-txt">'+(i+1)+'</text>'
          +(i<5?'<path class="fig-wire" d="M'+(x+80)+',58 L'+(x+90)+',58"/>':"");
      }
      fig.insertAdjacentHTML("afterbegin", svg(boxes
        +'<text x="20" y="120" class="fig-h fig-pipe-t"></text>', "0 0 560 140"));
      var L=(window.I18N&&I18N.lang()==="en")?"en":"ro";
      stepper(fig, 6, function(i){
        fig.querySelectorAll(".fig-pipe").forEach(function(r){
          r.classList.toggle("on", +r.getAttribute("data-p") < i);
        });
        fig.querySelector(".fig-pipe-t").textContent = i===0 ? "" : (T("f.step","Pas")+" "+i+" / 6 — "+pasi[L][i-1]);
      });
    }
  };
  FIG["async-counter"]=FIG.counter(true);
  FIG["sync-counter"]=FIG.counter(false);

  function init(){
    document.querySelectorAll(".fig-anim[data-fig]").forEach(function(fig){
      var kind=fig.getAttribute("data-fig");
      if(FIG[kind]) FIG[kind](fig);
    });
    if(REDUS){
      document.querySelectorAll(".fig-svg").forEach(function(s){
        try{ if(s.pauseAnimations) s.pauseAnimations(); }catch(e){}
      });
    }
    if(!REDUS && "IntersectionObserver" in window){
      var io=new IntersectionObserver(function(es){
        es.forEach(function(e){ e.target[e.isIntersecting?"unpauseAnimations":"pauseAnimations"](); });
      });
      document.querySelectorAll(".fig-svg").forEach(function(s){ if(s.pauseAnimations) io.observe(s); });
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init); else init();
})();
