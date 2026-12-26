/* circuit.js — Constructor de circuite, varianta Logisim: planșă infinită
   (pan/zoom), drag-and-drop din paletă, fire trase cu mouse-ul, simulare live,
   ceas, bistabili, afișaj 7 segmente, presetări, salvare locală, undo.
   Motorul de simulare e cel din logic.js (Kleene, coadă de evenimente);
   desenul porților e cel din schematics.js. Bilingv: textele trec prin tr(),
   ca în logic.js — același fișier servește pagina RO și geamănul EN. */
(function(){
  "use strict";
  var NS = 'http://www.w3.org/2000/svg';
  var L = window.LabLogic;
  var EN = function(){ return (document.documentElement.getAttribute('lang')||'ro').slice(0,2)==='en'; };
  function tr(ro, en){ return EN() ? en : ro; }
  function $(id){ return document.getElementById(id); }
  var stage = $('stage'), svg = $('plans'), viewport = $('viewport'),
      wiresSvg = $('wires'), compsSvg = $('comps'), ghostSvg = $('ghost'),
      tempWire = $('tempWire');
  var paletteEl = $('palette'), selNow = $('selNow'), hintEl = $('hint'),
      simInfo = $('simInfo'), loopWarn = $('loopWarn'), saveState = $('saveState'),
      toolbarEl = $('toolbar'), clockbarEl = $('clockbar'), presetsEl = $('presets');
  var MAX_EVENTS = 1000, SAVE_KEY = 'circuite:v2', GRID = 10;

  /* ---------- model ---------- */
  var TYPES = ['IN','OUT','CLK','AND','OR','NOT','NAND','NOR','XOR','XNOR','DFF','JKFF','SEG7'];
  function nInputs(t){
    if (t==='IN' || t==='CLK') return 0;
    if (t==='OUT' || t==='NOT') return 1;
    if (t==='DFF') return 2;
    if (t==='JKFF') return 3;
    if (t==='SEG7') return 7;
    return 2;
  }
  function typeLabel(t){
    if (t==='IN') return tr('Intrare','Input');
    if (t==='OUT') return tr('Ieșire (LED)','Output (LED)');
    if (t==='CLK') return tr('Ceas','Clock');
    if (t==='SEG7') return tr('Afișaj 7 segmente','7-segment display');
    if (t==='DFF') return tr('Bistabil D','D flip-flop');
    if (t==='JKFF') return tr('Bistabil JK','JK flip-flop');
    return tr('Poartă ','Gate ') + t;
  }
  var state = {
    comps: [], nextId: 1,
    view: {x: 20, y: 20, k: 1},
    selectedType: null, selectedComp: null, selectedWire: null,
    pendingSrc: null,
    clock: {running: false, speed: 1, timer: null},
    undoStack: []
  };
  function byId(id){ for (var i=0;i<state.comps.length;i++) if (state.comps[i].id===id) return state.comps[i]; return null; }
  function snap(v){ return Math.round(v/GRID)*GRID; }
  function addComp(type, x, y, value){
    var c = {id: state.nextId++, type: type, x: snap(x), y: snap(y),
      value: type==='IN' ? (value==null?0:value) : (type==='CLK' ? 0 : 'X'),
      ins: [], q: 0, prevClk: 'X', seg: ''};
    for (var i=0;i<nInputs(type);i++) c.ins.push(null);
    state.comps.push(c);
    return c;
  }
  function connect(srcId, targetId, idx){
    var t = byId(targetId); if (!t || idx==null || idx>=t.ins.length) return false;
    if (srcId===targetId) return false;
    t.ins[idx] = srcId;
    return true;
  }
  function disconnect(targetId, idx){
    var t = byId(targetId); if (!t || idx==null) return;
    t.ins[idx] = null;
  }
  function removeComp(id){
    state.comps = state.comps.filter(function(c){ return c.id!==id; });
    state.comps.forEach(function(c){ c.ins = c.ins.map(function(s){ return s===id?null:s; }); });
    if (state.selectedComp===id) state.selectedComp = null;
    if (state.pendingSrc && state.pendingSrc.comp===id) state.pendingSrc = null;
  }
  function dependents(id){
    var out = [];
    state.comps.forEach(function(c){ c.ins.forEach(function(s){ if (s===id) out.push(c.id); }); });
    return out;
  }
  function snapshot(){ return JSON.stringify({comps: state.comps, nextId: state.nextId}); }
  function pushUndo(){
    state.undoStack.push(snapshot());
    if (state.undoStack.length > 50) state.undoStack.shift();
    updateToolbar();
  }
  function undo(){
    if (!state.undoStack.length) return;
    var s = JSON.parse(state.undoStack.pop());
    state.comps = s.comps; state.nextId = s.nextId;
    state.selectedComp = null; state.selectedWire = null; state.pendingSrc = null;
    simulate(); render(); saveSoon(); updateToolbar();
  }
  function restore(data){
    state.comps = data.comps.filter(function(c){
      return c && TYPES.indexOf(c.type)>=0 && typeof c.x==='number' && typeof c.y==='number' && c.ins instanceof Array;
    });
    state.nextId = data.nextId || (state.comps.reduce(function(m,c){ return Math.max(m,c.id); },0)+1);
    state.comps.forEach(function(c){
      if (c.type==='DFF' || c.type==='JKFF'){ if (typeof c.q!=='number') c.q = 0; if (c.prevClk==null) c.prevClk = 'X'; }
      if (c.type==='IN' && c.value!=='X') c.value = c.value?1:0;
      if (c.type==='CLK') c.value = 0;
    });
  }

  /* ---------- simulation (Kleene, event queue — same engine as before) ---------- */
  function evalComp(c){
    if (c.type==='IN' || c.type==='CLK') return c.value;
    if (c.type==='SEG7') return 'X';
    var vals = c.ins.map(function(s){
      if (s==null) return 'X';
      var src = byId(s);
      return src ? src.value : 'X';
    });
    if (c.type==='OUT') return vals[0];
    if (c.type==='DFF' || c.type==='JKFF') return c.q;
    return L.evalGate(c.type, vals);
  }
  /* Sample every flip-flop first, then commit: all FFs on one clock see the OLD outputs. */
  function clockFFs(){
    function val(s){ var x = s==null ? null : byId(s); return x ? x.value : 'X'; }
    var upd = [];
    state.comps.forEach(function(c){
      if (c.type!=='DFF' && c.type!=='JKFF') return;
      var clk = val(c.ins[c.ins.length-1]), q = c.q;
      if (c.type==='DFF' && c.prevClk===0 && clk===1) q = val(c.ins[0]);
      if (c.type==='JKFF' && c.prevClk===1 && clk===0){
        var j = val(c.ins[0]), k = val(c.ins[1]);
        if (j===0 && k===0) q = c.q;
        else if (j===1 && k===0) q = 1;
        else if (j===0 && k===1) q = 0;
        else if (j===1 && k===1) q = c.q==='X' ? 'X' : 1-c.q;
        else q = 'X';
      }
      c.prevClk = (clk===0 || clk===1) ? clk : 'X';
      if (q!==c.q) upd.push([c, q]);
    });
    upd.forEach(function(u){ u[0].q = u[1]; });
    return upd.length > 0;
  }
  function simulate(){
    /* Valorile se păstrează între rulări (fără reset la X): altfel circuitele
       cu reacție (latch, bistabili) și-ar pierde starea la fiecare comutare,
       pentru că în logica Kleene un X pe buclă nu se mai rezolvă niciodată.
       Toate componentele sunt puse în coadă la t=0, deci orice schimbare de
       topologie (fir legat/dezlegat, componentă ștearsă) se re-evaluează;
       o componentă își propagă mai departe ieșirea doar dacă i s-a schimbat
       valoarea (sau e intrare/ceas, care propagă mereu). */
    var events = 0, looped = false, rounds = 0;
    function settle(){
      var queue = state.comps.map(function(c){ return c.id; }), n = 0;
      while (queue.length) {
        if (++n > MAX_EVENTS) { looped = true; break; }
        var c = byId(queue.shift());
        if (!c) continue;
        var nv = evalComp(c);
        if (nv !== c.value) { c.value = nv; dependents(c.id).forEach(function(d){ queue.push(d); }); }
      }
      events += n;
    }
    settle();
    while (clockFFs()) { if (++rounds > 64) { looped = true; break; } settle(); }
    loopWarn.textContent = looped ? tr('Buclă de reacție detectată: simularea s-a oprit după ','Feedback loop detected: the simulation stopped after ') + MAX_EVENTS + tr(' evenimente (gardă de iterații). Ieșirile rămase necunoscute (X) arată că schema are feedback fără stabilizare.',' events (iteration guard). Outputs still unknown (X) mean the circuit has unstabilised feedback.') : '';
    var outs = state.comps.filter(function(c){ return c.type==='OUT'; });
    var segs = state.comps.filter(function(c){ return c.type==='SEG7'; });
    var parts = [];
    outs.forEach(function(o){ parts.push('OUT'+o.id+' = '+o.value); });
    segs.forEach(function(s){ parts.push('7SEG'+s.id+' = '+segDigit(s)); });
    simInfo.textContent = parts.length ? tr('Ieșiri: ','Outputs: ') + parts.join(' · ') + ' · ' + events + tr(' evenimente simulate.',' events simulated.') : tr('Adaugă o ieșire (OUT) ca să vezi rezultatul.','Add an output (OUT) to see the result.');
    return {events: events, looped: looped};
  }
  /* Labul se marchează făcut doar la o acțiune a utilizatorului (așezare de
     componentă / legare de fir), nu la încărcarea unui preset. */
  function markLabDone(){
    if (window.Progress && typeof Progress.setProgress === 'function') { try { Progress.setProgress('logica','lab:circuite',1); } catch(e){} }
  }
  /* Cifra afișată de un 7SEG, din cele 7 intrări (a..g). '?' = intrări necunoscute. */
  var SEG_MAP = {'1111110':'0','0110000':'1','1101101':'2','1111001':'3','0110011':'4',
    '1011011':'5','1011111':'6','1110000':'7','1111111':'8','1111011':'9',
    '1110111':'A','0011111':'b','1001110':'C','0111101':'d','1001111':'E','1000111':'F'};
  function segBits(c){
    var bits = '';
    for (var i=0;i<7;i++){
      var s = c.ins[i], src = s==null ? null : byId(s);
      var v = src ? src.value : 'X';
      if (v==='X') return null;
      bits += v;
    }
    return bits;
  }
  function segDigit(c){
    var bits = segBits(c);
    if (bits==null) return '?';
    return SEG_MAP[bits] || '-';
  }

  /* ---------- geometry ---------- */
  /* Porturi în coordonate locale (originea = colțul stânga-sus al componentei). */
  function geom(c){
    switch (c.type){
      case 'IN': return {w:28, h:56, ins:[], out:[34,28]};
      case 'OUT': return {w:40, h:56, ins:[[0,28]], out:null};
      case 'CLK': return {w:40, h:56, ins:[], out:[40,28]};
      case 'DFF': return {w:64, h:56, ins:[[0,14],[0,42]], out:[64,28]};
      case 'JKFF': return {w:64, h:84, ins:[[0,14],[0,42],[0,70]], out:[64,42]};
      case 'SEG7': return {w:64, h:128, ins:[[0,8],[0,24],[0,40],[0,56],[0,72],[0,88],[0,104]], out:null};
      case 'NOT': return {w:48, h:56, ins:[[0,28]], out:[48,28]};
      default: return {w:64, h:56, ins:[[0,14],[0,42]], out:[Schematics.bodyWidth(c.type),28]};
    }
  }
  /* Loc liber pentru o componentă nouă: dacă punctul de așezare se suprapune
     cu o componentă existentă, decalăm spre dreapta (câte 80 px) și, după
     5 încercări, în jos — ca o componentă așezată prin atingere sau trasă
     din paletă să nu mai cadă exact peste alta. */
  function seSuprapune(x, y, w, h){
    return state.comps.some(function(c){
      var g = geom(c);
      return x < c.x+g.w+8 && x+w+8 > c.x && y < c.y+g.h+8 && y+h+8 > c.y;
    });
  }
  function freeSpot(x, y, type){
    var g = geom({type: type});
    var fx = snap(x), fy = snap(y), inc = 0;
    while (seSuprapune(fx, fy, g.w, g.h) && inc < 40){
      inc++;
      fx += 80;
      if (inc % 5 === 0){ fx = snap(x); fy += 80; }
    }
    return {x: fx, y: fy};
  }
  function portLabel(c, i){
    if (c.type==='DFF') return i===0 ? 'D' : 'CLK';
    if (c.type==='JKFF') return i===0 ? 'J' : (i===1 ? 'K' : 'CLK');
    if (c.type==='SEG7') return 'abcdefg'[i];
    if (c.type==='OUT') return 'I1';
    return 'I'+(i+1);
  }
  function portPos(compId, isOut, idx){
    var c = byId(compId);
    if (!c) return null;
    var g = geom(c);
    if (isOut){
      if (!g.out) return null;
      return [c.x+g.out[0], c.y+g.out[1]];
    }
    var p = g.ins[idx];
    return p ? [c.x+p[0], c.y+p[1]] : null;
  }
  function valClass(v){ return v===1 ? '1' : (v===0 ? '0' : 'X'); }

  /* ---------- rendering ---------- */
  function applyView(){
    viewport.setAttribute('transform', 'translate('+state.view.x+','+state.view.y+') scale('+state.view.k+')');
    var zl = $('zoomLabel'); if (zl) zl.textContent = Math.round(state.view.k*100)+'%';
  }
  function wireClass(v){ return v===1 ? 'w1' : (v===0 ? 'w0' : 'wX'); }
  function render(){
    applyView();
    var fanout = {};
    state.comps.forEach(function(c){ c.ins.forEach(function(src){ if (src) fanout[src]=(fanout[src]||0)+1; }); });
    var w = '';
    state.comps.forEach(function(c){
      c.ins.forEach(function(src, i){
        if (!src) return;
        var a = portPos(src, true, 0), b = portPos(c.id, false, i);
        if (!a || !b) return;
        var sv = byId(src), v = sv ? sv.value : 'X';
        var sel = state.selectedWire && state.selectedWire.target===c.id && state.selectedWire.idx===i;
        var d = Schematics.wirePath(a, b);
        w += '<path class="wire-hit" data-wire="'+c.id+':'+i+'" d="'+d+'"/>'
          + '<path class="lab-wire '+wireClass(v)+(sel?' sel':'')+'" d="'+d+'"/>';
        if (fanout[src]>1) w += Schematics.junction(a[0], a[1]);
      });
    });
    wiresSvg.innerHTML = w;
    var h = '';
    state.comps.forEach(function(c){ h += compHTML(c); });
    compsSvg.innerHTML = h;
    updateToolbar(); updateClockbar();
  }
  /* one render per frame */
  var renderQueued = false;
  function requestRender(){
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function(){ renderQueued = false; render(); });
  }
  function portHTML(c, p, kind, idx, filled){
    var label = kind==='out' ? 'Y' : portLabel(c, idx);
    var lx = kind==='out' ? p[0]+12 : p[0]-12;
    var cls = kind==='out' ? '' : ' l';
    return '<circle class="port-hit" data-port="'+kind+':'+idx+'" data-cid="'+c.id+'" cx="'+p[0]+'" cy="'+p[1]+'" r="16"/>'
      + '<circle class="port '+(kind==='out'?'out':'in')+(filled?' filled':'')+(state.pendingSrc && state.pendingSrc.comp===c.id && kind==='out'?' src':'')+'" data-port="'+kind+':'+idx+'" data-cid="'+c.id+'" cx="'+p[0]+'" cy="'+p[1]+'" r="6"/>'
      + '<text class="sch-port-t'+cls+'" x="'+lx+'" y="'+(p[1]+4)+'">'+label+'</text>';
  }
  function compHTML(c){
    var g = geom(c);
    var sel = state.selectedComp===c.id;
    var cls = 'comp v'+valClass(c.value)+(sel?' sel':'');
    var inner = '';
    if (sel) inner += '<rect class="sch-sel" x="-9" y="-9" width="'+(g.w+18)+'" height="'+(g.h+18)+'"/>';
    if (c.type==='IN'){
      inner += '<text class="sch-pin-label" x="14" y="10">IN'+c.id+'</text>'
        + '<rect class="sch-pin" x="0" y="14" width="28" height="28"/>'
        + '<text class="sch-pin-val" x="14" y="33">'+c.value+'</text>'
        + '<line x1="28" y1="28" x2="34" y2="28" class="lab-wire '+wireClass(c.value)+'"/>';
    } else if (c.type==='OUT'){
      inner += '<text class="sch-pin-label" x="20" y="10">OUT'+c.id+'</text>'
        + '<circle class="led led'+valClass(c.value)+'" cx="20" cy="28" r="13"/>'
        + '<text class="sch-pin-val" x="20" y="52">'+(c.value==='X'?'X':c.value)+'</text>';
    } else if (c.type==='CLK'){
      inner += '<text class="sch-pin-label" x="20" y="10">CLK</text>'
        + '<rect class="sch-pin" x="0" y="14" width="40" height="28"/>'
        + '<polyline class="sch-wave" points="5,36 13,36 13,20 21,20 21,36 29,36 29,20 37,20"/>'
        + '<text class="sch-pin-val" x="20" y="52">'+c.value+'</text>';
    } else if (c.type==='DFF' || c.type==='JKFF'){
      inner += '<rect class="sch-body" x="0" y="0" width="'+g.w+'" height="'+g.h+'"/>'
        + '<text class="sch-label" x="'+(g.w/2)+'" y="'+(g.h/2-2)+'">'+c.type+'</text>'
        + '<text class="sch-value" x="'+(g.w/2)+'" y="'+(g.h/2+16)+'">'+(c.q==='X'?'X':c.q)+'</text>'
        + '<text class="sch-port-t" x="'+(g.w-4)+'" y="'+(g.out[1]-8)+'">Q</text>';
      /* Triunghi de front la intrarea de ceas (D: crescător; JK: descrescător + bulă). */
      var cy = g.ins[g.ins.length-1][1];
      inner += '<polygon class="sch-tri" points="2,'+(cy-6)+' 10,'+cy+' 2,'+(cy+6)+'"/>';
      if (c.type==='JKFF') inner += '<circle class="sch-bubble" cx="-6" cy="'+cy+'" r="3.5"/>';
    } else if (c.type==='SEG7'){
      inner += seg7HTML(c);
    } else {
      inner += Schematics.gateSVG(c.type, 0, 0, {value: c.value==='X'?'X':c.value});
    }
    g.ins.forEach(function(p, i){
      inner += portHTML(c, p, 'in', i, !!c.ins[i]);
    });
    if (g.out) inner += portHTML(c, g.out, 'out', 0, false);
    return '<g class="'+cls+'" data-cid="'+c.id+'" transform="translate('+c.x+','+c.y+')">'+inner+'</g>';
  }
  /* Segmentele afișajului: a sus, g mijloc, d jos, f/b sus, e/c jos. */
  function seg7HTML(c){
    var bits = segBits(c) || '0000000';
    function on(i){ return bits[i]==='1'; }
    function seg(cls, pts, lit){
      return '<polygon class="seg '+(lit?'on':'')+'" points="'+pts+'"/>';
    }
    var s = '<rect class="sch-body" x="0" y="0" width="64" height="116"/>';
    s += seg(0, '12,4 52,4 48,12 16,12', on(0));           /* a */
    s += seg(0, '6,14 14,14 14,50 6,50', on(5));           /* f */
    s += seg(0, '50,14 58,14 58,50 50,50', on(1));         /* b */
    s += seg(0, '12,52 52,52 48,60 16,60', on(6));         /* g */
    s += seg(0, '6,62 14,62 14,98 6,98', on(4));           /* e */
    s += seg(0, '50,62 58,62 58,98 50,98', on(2));         /* c */
    s += seg(0, '12,100 52,100 48,108 16,108', on(3));     /* d */
    s += '<text class="sch-pin-val" x="32" y="128">'+segDigit(c)+'</text>';
    return s;
  }

  /* ---------- clock ---------- */
  /* drift-free clock; rAF stops by itself in a hidden tab */
  var clockRaf = 0;
  function setClockRunning(on){
    state.clock.running = on;
    cancelAnimationFrame(clockRaf);
    if (on){
      var half = Math.max(50, 1000/(2*state.clock.speed)), next = performance.now() + half;
      clockRaf = requestAnimationFrame(function loop(t){
        if (!state.clock.running) return;
        if (t >= next){
          clockTick();
          next += half;
          if (next < t) next = t + half;   // do not fire a burst after a stall
        }
        clockRaf = requestAnimationFrame(loop);
      });
    }
    updateClockbar();
  }
  function clockTick(){
    var changed = false;
    state.comps.forEach(function(c){ if (c.type==='CLK'){ c.value = c.value===1?0:1; changed = true; } });
    if (changed){ simulate(); render(); }   // no saveSoon(): clock phase is reset on load anyway
  }
  function clockStep(){
    clockTick(); clockTick(); // un ciclu complet 0→1→0
  }

  /* ---------- persistence ---------- */
  var saveTimer = null;
  function saveSoon(){
    if (saveTimer) return;
    saveTimer = setTimeout(function(){
      saveTimer = null;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({v:1, comps: state.comps, nextId: state.nextId, view: state.view, speed: state.clock.speed}));
        if (saveState) saveState.textContent = tr('Salvat automat ✓','Autosaved ✓');
      } catch(e){}
    }, 250);
  }
  function loadSaved(){
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d || !(d.comps instanceof Array)) return false;
      restore(d);
      if (d.view) state.view = d.view;
      if (d.speed) state.clock.speed = d.speed;
      return true;
    } catch(e){ return false; }
  }

  /* ---------- presets ---------- */
  function clearBoard(){ state.comps = []; state.nextId = 1; state.selectedComp = null; state.selectedWire = null; state.pendingSrc = null; }
  function presetXOR(){
    var a = addComp('IN', 40, 60, 0), b = addComp('IN', 40, 220, 0);
    var n1 = addComp('NAND', 220, 140);
    var n2 = addComp('NAND', 400, 60), n3 = addComp('NAND', 400, 220);
    var n4 = addComp('NAND', 580, 140);
    var o = addComp('OUT', 760, 140);
    connect(a.id, n1.id, 0); connect(b.id, n1.id, 1);
    connect(a.id, n2.id, 0); connect(n1.id, n2.id, 1);
    connect(b.id, n3.id, 0); connect(n1.id, n3.id, 1);
    connect(n2.id, n4.id, 0); connect(n3.id, n4.id, 1);
    connect(n4.id, o.id, 0);
  }
  function presetAdder(){
    var a = addComp('IN', 40, 60, 0), b = addComp('IN', 40, 180, 0), cin = addComp('IN', 40, 300, 0);
    var x1 = addComp('XOR', 220, 60), a1 = addComp('AND', 220, 180);
    var x2 = addComp('XOR', 400, 120), a2 = addComp('AND', 400, 260);
    var o1 = addComp('OR', 580, 200);
    var s = addComp('OUT', 760, 120), co = addComp('OUT', 760, 220);
    connect(a.id, x1.id, 0); connect(b.id, x1.id, 1);
    connect(a.id, a1.id, 0); connect(b.id, a1.id, 1);
    connect(x1.id, x2.id, 0); connect(cin.id, x2.id, 1);
    connect(cin.id, a2.id, 0); connect(x1.id, a2.id, 1);
    connect(a1.id, o1.id, 0); connect(a2.id, o1.id, 1);
    connect(x2.id, s.id, 0); connect(o1.id, co.id, 0);
  }
  function presetLatch(){
    var s = addComp('IN', 40, 80, 1), r = addComp('IN', 40, 240, 0);
    var n1 = addComp('NOR', 240, 80), n2 = addComp('NOR', 240, 240);
    var q = addComp('OUT', 420, 80), qb = addComp('OUT', 420, 240);
    connect(r.id, n1.id, 0); connect(n2.id, n1.id, 1);
    connect(s.id, n2.id, 0); connect(n1.id, n2.id, 1);
    connect(n1.id, q.id, 0); connect(n2.id, qb.id, 0);
  }
  function presetCounter(){
    var clk = addComp('CLK', 40, 60);
    var one = addComp('IN', 40, 200, 1);
    var j0 = addComp('JKFF', 240, 60), j1 = addComp('JKFF', 460, 60),
        j2 = addComp('JKFF', 680, 60), j3 = addComp('JKFF', 900, 60);
    var o0 = addComp('OUT', 280, 220), o1 = addComp('OUT', 500, 220),
        o2 = addComp('OUT', 720, 220), o3 = addComp('OUT', 940, 220);
    [j0, j1, j2, j3].forEach(function(j){ connect(one.id, j.id, 0); connect(one.id, j.id, 1); });
    connect(clk.id, j0.id, 2);
    connect(j0.id, j1.id, 2); connect(j1.id, j2.id, 2); connect(j2.id, j3.id, 2);
    connect(j0.id, o0.id, 0); connect(j1.id, o1.id, 0); connect(j2.id, o2.id, 0); connect(j3.id, o3.id, 0);
  }
  var PRESETS = [
    {id:'xor', name:function(){ return tr('XOR din NAND','XOR from NAND'); }, fn: presetXOR},
    {id:'adder', name:function(){ return tr('Sumator pe 1 bit','1-bit full adder'); }, fn: presetAdder},
    {id:'latch', name:function(){ return tr('Latch SR din NOR','SR latch from NOR'); }, fn: presetLatch},
    {id:'counter', name:function(){ return tr('Numărător 4 biți (JK)','4-bit ripple counter (JK)'); }, fn: presetCounter}
  ];
  function loadPreset(id){
    var p = null;
    PRESETS.forEach(function(x){ if (x.id===id) p = x; });
    if (!p) return;
    pushUndo();
    clearBoard();
    p.fn();
    state.view = {x: 20, y: 20, k: 1};
    simulate(); render(); saveSoon();
    hintEl.textContent = p.name() + tr(' — încărcat. Atinge o intrare ca s-o comuți.',' — loaded. Tap an input to toggle it.');
    if (id==='counter') setClockRunning(true);
    else if (!state.comps.some(function(c){ return c.type==='CLK'; })) setClockRunning(false);
  }

  /* ---------- truth table (combinational only) ---------- */
  function hasSequential(){
    return state.comps.some(function(c){ return c.type==='CLK' || c.type==='DFF' || c.type==='JKFF'; });
  }
  /* Feedback prin porți (ex. latch SR): există un ciclu în graful de dependențe. */
  function hasFeedback(){ var st={};
    function dfs(id){ if(st[id]===1) return true; if(st[id]===2) return false; st[id]=1;
      var c=byId(id); var r=!!c && c.ins.some(function(s){return s!=null && dfs(s);}); st[id]=2; return r; }
    return state.comps.some(function(c){return dfs(c.id);}); }
  function truthTable(){
    var ins = state.comps.filter(function(c){ return c.type==='IN'; });
    var outs = state.comps.filter(function(c){ return c.type==='OUT'; });
    var segs = state.comps.filter(function(c){ return c.type==='SEG7'; });
    var out = $('ttOut');
    if (!ins.length || (!outs.length && !segs.length)) { out.innerHTML = '<p class="bad">'+tr('Ai nevoie de cel puțin o intrare și o ieșire.','You need at least one input and one output.')+'</p>'; return; }
    if (ins.length > 4) { out.innerHTML = '<p class="bad">'+tr('Prea multe intrări (','Too many inputs (')+ins.length+tr(') — tabelul se face pentru cel mult 4.',' — the table covers at most 4.')+'</p>'; return; }
    if (hasSequential()) { out.innerHTML = '<p class="bad">'+tr('Tabelul de adevăr e pentru circuite combinaționale — scoate ceasul și bistabilii (starea lor depinde de istoric, nu doar de intrări).','The truth table is for combinational circuits — remove the clock and flip-flops (their state depends on history, not just on the inputs).')+'</p>'; return; }
    if (hasFeedback()) { out.innerHTML = '<p class="bad">'+tr('Circuitul are reacție (fire care se întorc, ex. latch SR) — tabelul de adevăr nu se poate face: ieșirea depinde de istoric, nu doar de intrări.','The circuit has feedback (wires looping back, e.g. an SR latch) — no truth table can be made: the output depends on history, not just on the inputs.')+'</p>'; return; }
    var savedVals = state.comps.map(function(c){ return c.value; });
    var html = '<table><tr>' + ins.map(function(c){ return '<th>IN'+c.id+'</th>'; }).join('') + outs.map(function(c){ return '<th>OUT'+c.id+'</th>'; }).join('') + segs.map(function(c){ return '<th>7SEG'+c.id+'</th>'; }).join('') + '</tr>';
    for (var m=0; m < (1<<ins.length); m++) {
      ins.forEach(function(c,i){ c.value = (m >> (ins.length-1-i)) & 1; });
      simulate();
      html += '<tr>' + ins.map(function(c){ return '<td>'+c.value+'</td>'; }).join('') + outs.map(function(c){ return '<td><b>'+c.value+'</b></td>'; }).join('') + segs.map(function(c){ return '<td><b>'+segDigit(c)+'</b></td>'; }).join('') + '</tr>';
    }
    html += '</table>';
    out.innerHTML = '<div style="overflow-x:auto">'+html+'</div>';
    state.comps.forEach(function(c,i){ c.value = savedVals[i]; });
    simulate(); render();
  }
  /* NAND-only / NOR-only conversion counts (S3). */
  var NAND_COST = {AND:2, OR:3, NAND:1, NOR:4, XOR:4, XNOR:5, NOT:1};
  var NOR_COST  = {AND:3, OR:2, NAND:4, NOR:1, XOR:5, XNOR:4, NOT:1};
  function conversion(){
    var gates = state.comps.filter(function(c){ return NAND_COST[c.type]; });
    var out = $('convOut');
    if (!gates.length) { out.innerHTML = '<p class="muted">'+tr('Nu ai porți pe planșă încă.','No gates on the board yet.')+'</p>'; return; }
    function conv(cost, name){
      var total = gates.reduce(function(s,g){ return s + cost[g.type]; }, 0);
      var det = gates.map(function(g){ return g.type + ' → ' + cost[g.type]; }).join(', ');
      var caps = Math.ceil(total/4);
      return '<p><b>' + name + ':</b> ' + total + tr(' porți în ',' gates in ') + caps + tr(' capsule (4 porți/capsulă).',' chips (4 gates/chip).')+'<br><span class="muted">' + det + '</span></p>';
    }
    out.innerHTML = '<p>'+tr('Porți în schemă: ','Gates in the circuit: ') + gates.length + ' (' + gates.map(function(g){ return g.type; }).join(', ') + ').</p>'
      + conv(NAND_COST, tr('Varianta NAND-only','NAND-only version')) + conv(NOR_COST, tr('Varianta NOR-only','NOR-only version'))
      + '<p class="muted">'+tr('Regula: o poartă AND din 2 porți NAND (poarta + inversorul), OR din 3, XOR din 4 (schema ingenioasă refolosește poarta din mijloc). Negarea unei variabile se face legând intrările unei porți împreună.','Rule: an AND gate from 2 NAND gates (gate + inverter), OR from 3, XOR from 4 (the clever circuit shares the middle gate). Negating a variable is done by tying a gate\'s inputs together.')+'</p>';
  }

  /* ---------- toolbar / palette / presets UI ---------- */
  function buildPalette(){
    var h = '';
    TYPES.forEach(function(t){
      h += '<button type="button" data-type="'+t+'" class="'+(state.selectedType===t?'sel':'')+'">'+typeLabel(t)+'</button>';
    });
    paletteEl.innerHTML = h;
    selNow.textContent = state.selectedType ? typeLabel(state.selectedType) : tr('nimic','nothing');
  }
  function updateToolbar(){
    var tb = toolbarEl;
    if (!tb) return;
    var u = tb.querySelector('[data-action="undo"]'); if (u) u.disabled = !state.undoStack.length;
    var d = tb.querySelector('[data-action="delete"]'); if (d) d.disabled = !(state.selectedComp || state.selectedWire);
    var c = tb.querySelector('[data-action="clear"]'); if (c) c.disabled = !state.comps.length;
  }
  function updateClockbar(){
    var cb = clockbarEl;
    if (!cb) return;
    var hasClk = state.comps.some(function(c){ return c.type==='CLK'; });
    var play = cb.querySelector('[data-action="clk-play"]');
    if (play){ play.textContent = state.clock.running ? '⏸ '+tr('Pauză','Pause') : '▶ '+tr('Ceas','Clock'); play.disabled = !hasClk && !state.clock.running; play.setAttribute('aria-pressed', state.clock.running?'true':'false'); }
    var step = cb.querySelector('[data-action="clk-step"]'); if (step) step.disabled = !hasClk;
    var st = cb.querySelector('#clkState');
    if (st) st.textContent = !hasClk ? tr('Fără ceas pe planșă — adaugă o componentă Ceas.','No clock on the board — add a Clock component.') : (state.clock.running ? '▶ '+state.clock.speed+' Hz' : '⏸ '+tr('oprit','paused')+' · '+state.clock.speed+' Hz');
    var sel = cb.querySelector('#clkSpeed'); if (sel) sel.value = String(state.clock.speed);
  }
  function buildToolbar(){
    toolbarEl.innerHTML =
      '<button type="button" data-action="zoom-out" aria-label="'+tr('Micșorează','Zoom out')+'">−</button>'
      + '<span id="zoomLabel" class="mono">100%</span>'
      + '<button type="button" data-action="zoom-in" aria-label="'+tr('Mărește','Zoom in')+'">+</button>'
      + '<button type="button" data-action="fit">'+tr('Potrivește','Fit view')+'</button>'
      + '<button type="button" data-action="pan-up" aria-label="'+tr('Sus','Up')+'">↑</button>'
      + '<button type="button" data-action="pan-left" aria-label="'+tr('Stânga','Left')+'">←</button>'
      + '<button type="button" data-action="pan-down" aria-label="'+tr('Jos','Down')+'">↓</button>'
      + '<button type="button" data-action="pan-right" aria-label="'+tr('Dreapta','Right')+'">→</button>'
      + '<button type="button" data-action="undo">↩ '+tr('Înapoi','Undo')+'</button>'
      + '<button type="button" data-action="delete">'+tr('Șterge','Delete')+'</button>'
      + '<button type="button" data-action="clear">'+tr('Golește planșa','Clear board')+'</button>';
    clockbarEl.innerHTML =
      '<button type="button" data-action="clk-play">▶ '+tr('Ceas','Clock')+'</button>'
      + '<button type="button" data-action="clk-step">'+tr('Pas (un ciclu)','Step (one cycle)')+'</button>'
      + '<label class="mono" for="clkSpeed">'+tr('Viteză:','Speed:')+'</label>'
      + '<select id="clkSpeed"><option value="0.5">0.5 Hz</option><option value="1">1 Hz</option><option value="2">2 Hz</option><option value="4">4 Hz</option></select>'
      + '<span id="clkState" class="muted"></span>';
  }
  function buildPresets(){
    var h = '';
    PRESETS.forEach(function(p){
      h += '<button type="button" data-preset="'+p.id+'">'+p.name()+'</button>';
    });
    presetsEl.innerHTML = h;
  }
  function deleteSelection(){
    if (state.selectedWire){
      pushUndo();
      disconnect(state.selectedWire.target, state.selectedWire.idx);
      state.selectedWire = null;
      simulate(); render(); saveSoon(); updateToolbar();
      return;
    }
    if (!state.selectedComp){ hintEl.textContent = tr('Atinge mai întâi o componentă (sau un fir) ca s-o selectezi.','Tap a component (or a wire) first to select it.'); return; }
    pushUndo();
    removeComp(state.selectedComp);
    simulate(); render(); saveSoon(); updateToolbar();
  }

  /* ---------- view helpers ---------- */
  /* measure once per gesture */
  var rectCache = null;
  function stageRect(){ return rectCache || stage.getBoundingClientRect(); }
  svg.addEventListener('pointerdown', function(){ rectCache = stage.getBoundingClientRect(); }, true);
  ['pointerup','pointercancel','resize','scroll'].forEach(function(n){
    window.addEventListener(n, function(){ rectCache = null; }, {capture:true, passive:true});
  });
  function toWorld(cx, cy){
    var r = stageRect();
    return {x: (cx - r.left - state.view.x)/state.view.k, y: (cy - r.top - state.view.y)/state.view.k};
  }
  function zoomAt(cx, cy, factor){
    var r = stageRect();
    var wx = (cx - r.left - state.view.x)/state.view.k;
    var wy = (cy - r.top - state.view.y)/state.view.k;
    var k2 = Math.max(0.25, Math.min(3, state.view.k*factor));
    state.view.k = k2;
    state.view.x = cx - r.left - wx*k2;
    state.view.y = cy - r.top - wy*k2;
    applyView(); saveSoon();
  }
  function fitView(){
    if (!state.comps.length){ state.view = {x:20, y:20, k:1}; applyView(); saveSoon(); return; }
    var minX=1e9, minY=1e9, maxX=-1e9, maxY=-1e9;
    state.comps.forEach(function(c){
      var g = geom(c);
      minX = Math.min(minX, c.x); minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x+g.w); maxY = Math.max(maxY, c.y+g.h);
    });
    var r = stageRect(), pad = 40;
    var k = Math.max(0.25, Math.min(1.5, Math.min((r.width-pad*2)/(maxX-minX), (r.height-pad*2)/(maxY-minY))));
    state.view.k = k;
    state.view.x = (r.width - (maxX-minX)*k)/2 - minX*k;
    state.view.y = (r.height - (maxY-minY)*k)/2 - minY*k;
    applyView(); saveSoon();
  }
  function panBy(dx, dy){
    state.view.x += dx; state.view.y += dy;
    applyView(); saveSoon();
  }

  /* ---------- pointer interaction ---------- */
  var gesture = null;
  var pointers = new Map();
  function closestAttr(el, attr){
    while (el && el!==svg){
      if (el.getAttribute && el.getAttribute(attr)!=null) return el;
      el = el.parentNode;
    }
    return null;
  }
  function nearestInPort(wx, wy, excludeComp){
    var best = null, bestD = 26;
    state.comps.forEach(function(c){
      if (c.id===excludeComp) return;
      geom(c).ins.forEach(function(p, i){
        var d = Math.hypot(c.x+p[0]-wx, c.y+p[1]-wy);
        if (d < bestD){ bestD = d; best = {comp: c.id, idx: i}; }
      });
    });
    return best;
  }
  /* Ieșirea cea mai apropiată de punct (pentru tragerea unui fir de la o
     intrare spre o ieșire); raza de prindere 16, ca cercul portului. */
  function nearestOutPort(wx, wy, excludeComp){
    var best = null, bestD = 16;
    state.comps.forEach(function(c){
      if (c.id===excludeComp) return;
      var g = geom(c);
      if (!g.out) return;
      var d = Math.hypot(c.x+g.out[0]-wx, c.y+g.out[1]-wy);
      if (d < bestD){ bestD = d; best = c.id; }
    });
    return best;
  }
  function showTempWire(a, b){
    tempWire.style.display = '';
    tempWire.setAttribute('d', Schematics.wirePath(a, b));
  }
  function hideTempWire(){ tempWire.style.display = 'none'; }
  function showGhost(type, wx, wy){
    var c = {id: 0, type: type, x: snap(wx)-32, y: snap(wy)-28, value: 'X', ins: [], q: 0, prevClk: 'X'};
    var body = '';
    if (type==='IN' || type==='OUT' || type==='CLK' || type==='DFF' || type==='JKFF' || type==='SEG7'){
      body = '<rect x="0" y="0" width="64" height="56" fill="none" stroke="currentColor" stroke-dasharray="4 3"/><text x="32" y="32" text-anchor="middle" font-size="12">'+type+'</text>';
    } else {
      body = Schematics.gateSVG(type, 0, 0, {});
    }
    ghostSvg.innerHTML = '<g transform="translate('+c.x+','+c.y+')" opacity="0.45">'+body+'</g>';
  }
  function hideGhost(){ ghostSvg.innerHTML = ''; }

  svg.addEventListener('pointerdown', function(ev){
    if (ev.button!=null && ev.button!==0) return;
    ev.preventDefault();
    try { svg.setPointerCapture(ev.pointerId); } catch(e){}
    pointers.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (pointers.size===2){
      gesture = {kind:'pinch', d0: pinchDist(), mid0: pinchMid(), view0: {x: state.view.x, y: state.view.y, k: state.view.k}};
      hideTempWire(); hideGhost();
      return;
    }
    var pt = toWorld(ev.clientX, ev.clientY);
    var portEl = closestAttr(ev.target, 'data-port');
    var wireEl = closestAttr(ev.target, 'data-wire');
    var compEl = closestAttr(ev.target, 'data-cid');
    if (portEl){
      var cid = +portEl.getAttribute('data-cid');
      var parts = portEl.getAttribute('data-port').split(':');
      var kind = parts[0], idx = +parts[1];
      if (kind==='out'){
        var p = portPos(cid, true, 0);
        gesture = {kind:'wire', src: cid, start: p, sx: ev.clientX, sy: ev.clientY, moved: false};
      } else {
        gesture = {kind:'inport', comp: cid, idx: idx, sx: ev.clientX, sy: ev.clientY, moved: false};
      }
      return;
    }
    if (wireEl){
      var wparts = wireEl.getAttribute('data-wire').split(':');
      gesture = {kind:'wiresel', target: +wparts[0], idx: +wparts[1], sx: ev.clientX, sy: ev.clientY, moved: false};
      return;
    }
    if (compEl){
      var c = byId(+compEl.getAttribute('data-cid'));
      if (c) gesture = {kind:'comp', comp: c, ox: c.x, oy: c.y, wx: pt.x, wy: pt.y, sx: ev.clientX, sy: ev.clientY, moved: false, undoPushed: false};
      return;
    }
    if (state.selectedType){
      gesture = {kind:'place', pt: pt, sx: ev.clientX, sy: ev.clientY, moved: false};
    } else {
      gesture = {kind:'pan', sx: ev.clientX, sy: ev.clientY, vx: state.view.x, vy: state.view.y, moved: false};
    }
  });
  function pinchDist(){
    var ps = Array.from(pointers.values());
    return Math.hypot(ps[0].x-ps[1].x, ps[0].y-ps[1].y);
  }
  function pinchMid(){
    var ps = Array.from(pointers.values());
    return {x: (ps[0].x+ps[1].x)/2, y: (ps[0].y+ps[1].y)/2};
  }
  window.addEventListener('pointermove', function(ev){
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (gesture && gesture.kind==='pinch' && pointers.size>=2){
      var d = pinchDist(), mid = pinchMid();
      if (gesture.d0 > 0){
        var r = stageRect();
        var wx = (gesture.mid0.x - r.left - gesture.view0.x)/gesture.view0.k;
        var wy = (gesture.mid0.y - r.top - gesture.view0.y)/gesture.view0.k;
        var k = Math.max(0.25, Math.min(3, gesture.view0.k * d/gesture.d0));
        state.view.k = k;
        state.view.x = mid.x - r.left - wx*k;
        state.view.y = mid.y - r.top - wy*k;
        applyView();
      }
      return;
    }
    if (!gesture) return;
    var dx = ev.clientX - gesture.sx, dy = ev.clientY - gesture.sy;
    if (Math.abs(dx)+Math.abs(dy) > 6) gesture.moved = true;
    var pt = toWorld(ev.clientX, ev.clientY);
    if (gesture.kind==='pan'){
      state.view.x = gesture.vx + dx; state.view.y = gesture.vy + dy;
      applyView();
    } else if (gesture.kind==='comp'){
      if (gesture.moved){
        if (!gesture.undoPushed){ pushUndo(); gesture.undoPushed = true; }
        var nx = snap(gesture.ox + (pt.x - gesture.wx)), ny = snap(gesture.oy + (pt.y - gesture.wy));
        if (nx !== gesture.comp.x || ny !== gesture.comp.y){
          gesture.comp.x = nx; gesture.comp.y = ny; requestRender();
        }
      }
    } else if (gesture.kind==='wire'){
      showTempWire(gesture.start, [snap(pt.x), snap(pt.y)]);
    } else if (gesture.kind==='inport'){
      var ip = portPos(gesture.comp, false, gesture.idx);
      if (ip) showTempWire(ip, [snap(pt.x), snap(pt.y)]);
    }
  });
  window.addEventListener('pointerup', function(ev){
    if (!pointers.has(ev.pointerId)) return;
    pointers.delete(ev.pointerId);
    if (gesture && gesture.kind==='pinch'){ gesture = null; saveSoon(); return; }
    if (!gesture) return;
    var g = gesture; gesture = null;
    hideTempWire();
    if (g.kind==='pan'){
      if (g.moved) saveSoon();
      else { // tap pe spațiul gol = deselectează
        state.selectedComp = null; state.selectedWire = null; state.pendingSrc = null;
        render(); updateToolbar();
      }
      return;
    }
    if (g.kind==='place'){
      if (!g.moved){
        pushUndo();
        var sp = freeSpot(g.pt.x-32, g.pt.y-28, state.selectedType);
        addComp(state.selectedType, sp.x, sp.y);
        simulate(); render(); saveSoon(); markLabDone();
        hintEl.textContent = typeLabel(state.selectedType) + tr(' așezat. Atinge din nou planșa pentru încă unul, sau alege altceva din paletă.',' placed. Tap the board again for another one, or pick something else from the palette.');
      }
      return;
    }
    if (g.kind==='comp'){
      if (!g.moved){
        var c = g.comp;
        if (c.type==='IN'){
          c.value = c.value===1 ? 0 : 1;
          simulate(); render(); saveSoon();
        } else {
          state.selectedComp = c.id; state.selectedWire = null;
          render(); updateToolbar();
        }
      } else { simulate(); render(); saveSoon(); }
      return;
    }
    if (g.kind==='wire'){
      if (!g.moved){
        state.pendingSrc = (state.pendingSrc && state.pendingSrc.comp===g.src) ? null : {comp: g.src};
        hintEl.textContent = state.pendingSrc ? tr('Acum atinge o intrare (portul din stânga) ca să legi firul.','Now tap an input (the left-hand port) to connect the wire.') : tr('Alege o componentă, apoi atinge planșa.','Pick a component, then tap the board.');
        render();
        return;
      }
      var pt = toWorld(ev.clientX, ev.clientY);
      var tgt = nearestInPort(pt.x, pt.y, g.src);
      if (tgt){
        pushUndo();
        connect(g.src, tgt.comp, tgt.idx);
        simulate(); render(); saveSoon(); markLabDone();
      }
      return;
    }
    if (g.kind==='inport'){
      if (g.moved){
        /* Tragere de la o intrare spre o ieșire: leagă firul invers. */
        var pt2 = toWorld(ev.clientX, ev.clientY);
        var src2 = nearestOutPort(pt2.x, pt2.y, g.comp);
        if (src2){
          pushUndo();
          connect(src2, g.comp, g.idx);
          simulate(); render(); saveSoon(); markLabDone();
        }
        return;
      }
      var c2 = byId(g.comp);
      if (!c2) return;
      if (state.pendingSrc){
        if (state.pendingSrc.comp !== g.comp){
          pushUndo();
          connect(state.pendingSrc.comp, g.comp, g.idx);
          simulate(); render(); saveSoon(); markLabDone();
        }
        state.pendingSrc = null; render();
      }
      return;
    }
    if (g.kind==='wiresel'){
      if (!g.moved){
        state.selectedWire = {target: g.target, idx: g.idx};
        state.selectedComp = null;
        var tc = byId(g.target), sv = tc && tc.ins[g.idx] ? byId(tc.ins[g.idx]) : null;
        hintEl.textContent = tr('Fir selectat: ','Selected wire: ') + (sv ? typeLabel(sv.type)+sv.id : '?') + ' → ' + (tc ? typeLabel(tc.type)+tc.id+'.'+portLabel(tc, g.idx) : '?') + tr(' — valoare ',' — value ') + (sv ? sv.value : 'X') + tr('. Apasă Șterge ca să-l scoți.','. Press Delete to remove it.');
        render(); updateToolbar();
      }
      return;
    }
  });
  window.addEventListener('pointercancel', function(ev){
    pointers.delete(ev.pointerId);
    gesture = null; hideTempWire(); hideGhost(); palDrag = null;
  });
  svg.addEventListener('wheel', function(ev){
    if (!(ev.ctrlKey || ev.metaKey)) return; // fără Ctrl/Cmd, rotița derulează pagina
    ev.preventDefault();
    zoomAt(ev.clientX, ev.clientY, ev.deltaY < 0 ? 1.12 : 1/1.12);
  }, {passive: false});
  stage.addEventListener('contextmenu', function(ev){ ev.preventDefault(); });

  /* ---------- palette: click = select tool, drag = place directly ---------- */
  var palDrag = null, suppressPalClick = false;
  paletteEl.addEventListener('pointerdown', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-type]') : null;
    if (!b) return;
    palDrag = {type: b.getAttribute('data-type'), sx: ev.clientX, sy: ev.clientY, moved: false, ghost: false};
  });
  window.addEventListener('pointermove', function(ev){
    if (!palDrag) return;
    if (Math.abs(ev.clientX-palDrag.sx)+Math.abs(ev.clientY-palDrag.sy) > 8){
      palDrag.moved = true;
      var pt = toWorld(ev.clientX, ev.clientY);
      var r = stageRect();
      if (ev.clientX>=r.left && ev.clientX<=r.right && ev.clientY>=r.top && ev.clientY<=r.bottom){
        showGhost(palDrag.type, pt.x, pt.y);
        palDrag.ghost = true;
      } else { hideGhost(); palDrag.ghost = false; }
    }
  });
  window.addEventListener('pointerup', function(ev){
    if (!palDrag) return;
    var d = palDrag; palDrag = null;
    if (d.moved){
      hideGhost();
      var r = stageRect();
      if (d.ghost && ev.clientX>=r.left && ev.clientX<=r.right && ev.clientY>=r.top && ev.clientY<=r.bottom){
        var pt = toWorld(ev.clientX, ev.clientY);
        pushUndo();
        var sp2 = freeSpot(pt.x-32, pt.y-28, d.type);
        addComp(d.type, sp2.x, sp2.y);
        simulate(); render(); saveSoon(); markLabDone();
      }
      suppressPalClick = true; // clickul care urmează după drag se ignoră
      setTimeout(function(){ suppressPalClick = false; }, 0);
      return;
    }
  });
  paletteEl.addEventListener('click', function(ev){
    if (suppressPalClick){ suppressPalClick = false; return; }
    var b = ev.target.closest ? ev.target.closest('[data-type]') : null;
    if (!b) return;
    var t = b.getAttribute('data-type');
    state.selectedType = (state.selectedType===t) ? null : t;
    state.pendingSrc = null;
    buildPalette();
    selNow.textContent = state.selectedType ? typeLabel(state.selectedType) : tr('nimic','nothing');
    hintEl.textContent = state.selectedType ? tr('Atinge planșa ca să așezi componenta (sau trage-o din paletă).','Tap the board to place the component (or drag it from the palette).') : tr('Alege o componentă, apoi atinge planșa.','Pick a component, then tap the board.');
  });
  toolbarEl.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-action');
    if (a==='zoom-in') zoomAt(stageRect().left+stageRect().width/2, stageRect().top+stageRect().height/2, 1.25);
    else if (a==='zoom-out') zoomAt(stageRect().left+stageRect().width/2, stageRect().top+stageRect().height/2, 1/1.25);
    else if (a==='fit') fitView();
    else if (a==='pan-up') panBy(0, 80);
    else if (a==='pan-down') panBy(0, -80);
    else if (a==='pan-left') panBy(80, 0);
    else if (a==='pan-right') panBy(-80, 0);
    else if (a==='undo') undo();
    else if (a==='delete') deleteSelection();
    else if (a==='clear'){ pushUndo(); clearBoard(); simulate(); render(); saveSoon(); updateToolbar(); }
  });
  clockbarEl.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-action');
    if (a==='clk-play') setClockRunning(!state.clock.running);
    else if (a==='clk-step') clockStep();
  });
  clockbarEl.addEventListener('change', function(ev){
    if (ev.target && ev.target.id==='clkSpeed'){
      state.clock.speed = parseFloat(ev.target.value) || 1;
      if (state.clock.running) setClockRunning(true);
      updateClockbar(); saveSoon();
    }
  });
  presetsEl.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-preset]') : null;
    if (!b) return;
    loadPreset(b.getAttribute('data-preset'));
  });
  $('tt').addEventListener('click', truthTable);
  $('conv').addEventListener('click', conversion);
  document.addEventListener('keydown', function(ev){
    var tag = (ev.target && ev.target.tagName) || '';
    if (tag==='INPUT' || tag==='SELECT' || tag==='TEXTAREA') return;
    if ((ev.key==='Delete' || ev.key==='Backspace') && (state.selectedComp || state.selectedWire)){
      ev.preventDefault(); deleteSelection();
    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key==='z' || ev.key==='Z')){
      ev.preventDefault(); undo();
    } else if (ev.key==='Escape'){
      state.selectedComp = null; state.selectedWire = null; state.pendingSrc = null; state.selectedType = null;
      buildPalette(); render(); updateToolbar();
    }
  });

  /* ---------- init ---------- */
  buildPalette(); buildToolbar(); buildPresets();
  if (!loadSaved()){ loadPreset('xor'); state.undoStack = []; }
  simulate(); render(); updateToolbar(); updateClockbar();
  selNow.textContent = tr('nimic','nothing');
  hintEl.textContent = tr('Trage o componentă din paletă pe planșă, sau atinge-o și apoi planșa. Trage de spațiul gol ca să muți vederea. Rotița mărește doar cu Ctrl (sau Cmd) apăsat.','Drag a component from the palette onto the board, or tap it and then the board. Drag empty space to pan the view. The wheel zooms only with Ctrl (or Cmd) held.');

  window.CircuitLab = {
    state: state, addComp: addComp, connect: connect, disconnect: disconnect,
    removeComp: removeComp, simulate: simulate, evalComp: evalComp,
    loadPreset: loadPreset, clockTick: clockTick, clockStep: clockStep,
    segDigit: segDigit, restore: restore, snapshot: snapshot,
    undo: undo, loadSaved: loadSaved, saveSoon: saveSoon,
    render: render, truthTable: truthTable, freeSpot: freeSpot, geom: geom,
    reset: function(){ state.comps=[]; state.nextId=1; state.undoStack=[]; state.selectedComp=null; state.selectedWire=null; }
  };
})();
