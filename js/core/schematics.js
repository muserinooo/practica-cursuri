/* schematics.js — simboluri de porți logice standard + rutare ortogonală de fire,
   pentru laboratoare (Constructor de circuite, MUX, Decodificator) și figurile de teorie.
   Porțile: AND (spate drept, față semicirculară), OR (spate curbat, față ascuțită),
   NOT (triunghi), XOR (OR + curbă suplimentară), NAND/NOR/XNOR (bule la ieșire). */
(function(){
  "use strict";
  var S = {};
  S.GATE_W = 64; S.GATE_H = 56; S.NOT_W = 48; S.BUBBLE_R = 5; S.BUBBLE_GAP = 10;
  S.hasBubble = function(t){ return t==="NAND" || t==="NOR" || t==="XNOR"; };
  S.baseOf = function(t){ return t==="NAND"?"AND" : t==="NOR"?"OR" : t==="XNOR"?"XOR" : t; };
  S.bodyWidth = function(t){
    return (t==="NOT" ? S.NOT_W : S.GATE_W) + (S.hasBubble(t) ? S.BUBBLE_GAP : 0);
  };
  /* Calea corpului porții, în coordonate absolute (x,y = colțul stânga-sus). */
  S.bodyPath = function(t, x, y, w, h){
    w = w || (t==="NOT" ? S.NOT_W : S.GATE_W); h = h || S.GATE_H;
    var b = S.baseOf(t);
    if(b==="AND") return "M"+x+","+y+" H"+(x+w-h/2)+" A"+(h/2)+","+(h/2)+" 0 0 1 "+(x+w-h/2)+","+(y+h)+" H"+x+" Z";
    if(b==="OR") return "M"+x+","+y+" Q"+(x+w*.55)+","+(y+h/2)+" "+x+","+(y+h)
      +" Q"+(x+w*.5)+","+(y+h*.72)+" "+(x+w)+","+(y+h/2)
      +" Q"+(x+w*.5)+","+(y+h*.28)+" "+x+","+y+" Z";
    if(b==="NOT") return "M"+x+","+y+" L"+(x+w)+","+(y+h/2)+" L"+x+","+(y+h)+" Z";
    /* XOR = OR + curbă suplimentară în spate (returnată separat, în S.extraPath). */
    return S.bodyPath("OR", x, y, w, h);
  };
  /* Curba suplimentară a porții XOR/XNOR (spatele dublu). */
  S.extraPath = function(t, x, y, w, h){
    w = w || S.GATE_W; h = h || S.GATE_H;
    if(S.baseOf(t)!=="XOR") return "";
    return "M"+(x-9)+","+y+" Q"+(x+w*.55-9)+","+(y+h/2)+" "+(x-9)+","+(y+h);
  };
  /* Poziția porturilor unei porți la (x,y): intrările pe stânga, ieșirea pe dreapta. */
  S.portIn = function(t, x, y, i){
    if(t==="NOT") return [x, y+28];
    return [x, y+14+i*28];
  };
  S.portOut = function(t, x, y){
    return [x + S.bodyWidth(t), y+28];
  };
  /* Un grup SVG complet pentru o poartă: corp + bulă + etichetă. o: {cls, label, value, valueCls} */
  S.gateSVG = function(t, x, y, o){
    o = o || {};
    var w = t==="NOT" ? S.NOT_W : S.GATE_W, h = S.GATE_H;
    var s = '<g class="sch-gate '+(o.cls||"")+'">';
    s += '<path class="sch-body" d="'+S.bodyPath(t,x,y,w,h)+'"/>';
    var ex = S.extraPath(t,x,y,w,h);
    if(ex) s += '<path class="sch-body sch-extra" d="'+ex+'"/>';
    if(S.hasBubble(t)) s += '<circle class="sch-bubble" cx="'+(x+w+S.BUBBLE_R)+'" cy="'+(y+h/2)+'" r="'+S.BUBBLE_R+'"/>';
    s += '<text class="sch-label" x="'+(x+w/2)+'" y="'+(y+h/2-2)+'">'+(o.label||t)+'</text>';
    if(o.value!=null) s += '<text class="sch-value" x="'+(x+w/2)+'" y="'+(y+h/2+16)+'">'+o.value+'</text>';
    s += '</g>';
    return s;
  };
  /* Fir ortogonal între două puncte: drept dacă sunt pe aceeași orizontală,
     altfel cot la jumătatea distanței. */
  S.wirePath = function(a, b){
    if(a[1]===b[1]) return "M"+a[0]+","+a[1]+" L"+b[0]+","+b[1];
    var mid = Math.round((a[0]+b[0])/2);
    return "M"+a[0]+","+a[1]+" H"+mid+" V"+b[1]+" H"+b[0];
  };
  S.junction = function(x, y){ return '<circle class="lab-junc" cx="'+x+'" cy="'+y+'" r="3.5"/>'; };
  /* Trapez de multiplexor (latura stângă verticală, dreapta înclinată). */
  S.muxTrap = function(x, y, w, hTop, hBot){
    return "M"+x+","+y+" H"+(x+w)+" L"+(x+w-18)+","+(y+hBot)+" H"+x+" Z";
  };
  window.Schematics = S;
})();
