/* Éditeur de dessin sur image : tracé de forage, fosses E/S, flèches, texte. */
(function () {
  'use strict';
  var COULEURS = [['#e11d2e', 'Rouge'], ['#1d4ed8', 'Bleu'], ['#f5b800', 'Jaune'], ['#16a34a', 'Vert'], ['#111111', 'Noir'], ['#ffffff', 'Blanc']];
  var TAILLES = [1, 1.8, 3];
  var OUTILS = [['forage', 'Forage'], ['ligne', 'Ligne'], ['fleche', 'Flèche'], ['libre', 'Libre'], ['E', 'Entrée'], ['S', 'Sortie'], ['texte', 'Texte']];

  var $ = function (id) { return document.getElementById(id); };
  var st = null; // état de l'éditeur ouvert

  function lw() { return Math.max(3, st.w / 220) * TAILLES[st.size]; }

  function contraste(c) { return (c === '#ffffff' || c === '#f5b800') ? '#111111' : '#ffffff'; }

  function dessiner(g, shapes, w, h) {
    shapes.forEach(function (s) { forme(g, s, w); });
  }

  function forme(g, s, w) {
    var base = Math.max(3, w / 220) * s.z;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = base;
    if (s.t === 'ligne' || s.t === 'forage' || s.t === 'fleche') {
      // contour clair pour la lisibilité sur satellite
      g.save(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = base + Math.max(2, base * 0.7);
      if (s.t === 'forage') g.setLineDash([base * 3, base * 2]);
      trace(g, s); g.restore();
      if (s.t === 'forage') g.setLineDash([base * 3, base * 2]);
      trace(g, s);
      g.setLineDash([]);
      if (s.t === 'fleche') tete(g, s, base);
    } else if (s.t === 'libre') {
      g.save(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = base + Math.max(2, base * 0.7);
      libre(g, s.pts); g.restore();
      libre(g, s.pts);
    } else if (s.t === 'pin') {
      var r = Math.max(14, w / 45) * (0.8 + s.z * 0.2);
      g.beginPath(); g.arc(s.x, s.y, r, 0, Math.PI * 2);
      g.fillStyle = s.c; g.fill();
      g.lineWidth = Math.max(2, r * 0.18); g.strokeStyle = contraste(s.c); g.stroke();
      g.fillStyle = contraste(s.c);
      g.font = '700 ' + Math.round(r * 1.25) + 'px Arial, Helvetica, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s.k, s.x, s.y + r * 0.06);
    } else if (s.t === 'texte') {
      var fs = Math.round(w / 38 * (0.7 + s.z * 0.3));
      g.font = '700 ' + fs + 'px Arial, Helvetica, sans-serif';
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.lineWidth = Math.max(3, fs * 0.22);
      g.strokeStyle = contraste(s.c) === '#ffffff' ? 'rgba(255,255,255,.95)' : 'rgba(0,0,0,.85)';
      g.strokeText(s.txt, s.x, s.y);
      g.fillStyle = s.c; g.fillText(s.txt, s.x, s.y);
    }
    g.restore();
  }
  function trace(g, s) { g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(s.b[0], s.b[1]); g.stroke(); }
  function libre(g, p) {
    g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) g.lineTo(p[0][0] + 0.1, p[0][1]);
    for (var i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
    g.stroke();
  }
  function tete(g, s, base) {
    var dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy);
    if (L < 2) return;
    var ux = dx / L, uy = dy / L, len = base * 5, lg = base * 2.6;
    var bx = s.b[0] - ux * len, by = s.b[1] - uy * len;
    g.beginPath();
    g.moveTo(s.b[0] + ux * base * 0.6, s.b[1] + uy * base * 0.6);
    g.lineTo(bx - uy * lg, by + ux * lg);
    g.lineTo(bx + uy * lg, by - ux * lg);
    g.closePath(); g.fill();
  }

  function redraw() {
    var g = st.ctx;
    g.clearRect(0, 0, st.w, st.h);
    g.drawImage(st.img, 0, 0, st.w, st.h);
    dessiner(g, st.shapes, st.w, st.h);
    if (st.cur) forme(g, st.cur, st.w);
    $('dr-undo').disabled = !st.shapes.length;
    $('dr-clear').disabled = !st.shapes.length;
  }

  function pos(e) {
    var r = st.cv.getBoundingClientRect();
    return [(e.clientX - r.left) * st.w / r.width, (e.clientY - r.top) * st.h / r.height];
  }

  function onDown(e) {
    if (!st || st.texteEnCours) return;
    e.preventDefault();
    var p = pos(e), o = st.outil, z = TAILLES[st.size];
    try { st.cv.setPointerCapture(e.pointerId); } catch (x) {}
    if (o === 'E' || o === 'S') {
      st.shapes.push({ t: 'pin', k: o, x: p[0], y: p[1], c: st.coul, z: z });
      redraw(); return;
    }
    if (o === 'texte') { demanderTexte(p); return; }
    if (o === 'libre') st.cur = { t: 'libre', pts: [p], c: st.coul, z: z };
    else st.cur = { t: o, a: p, b: p, c: st.coul, z: z };
    st.drag = true; redraw();
  }
  function onMove(e) {
    if (!st || !st.drag || !st.cur) return;
    e.preventDefault();
    var p = pos(e);
    if (st.cur.t === 'libre') st.cur.pts.push(p); else st.cur.b = p;
    redraw();
  }
  function onUp(e) {
    if (!st || !st.drag) return;
    st.drag = false;
    var s = st.cur; st.cur = null;
    if (s) {
      var ok = s.t === 'libre' ? s.pts.length > 1 : Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > st.w / 100;
      if (ok) st.shapes.push(s);
    }
    redraw();
  }

  function demanderTexte(p) {
    st.texteEnCours = p;
    var bar = $('dr-texte'); bar.hidden = false;
    var inp = $('dr-texte-in'); inp.value = '';
    setTimeout(function () { inp.focus(); }, 30);
  }
  function validerTexte(ok) {
    var p = st.texteEnCours; if (!p) return;
    var v = $('dr-texte-in').value.trim();
    st.texteEnCours = null; $('dr-texte').hidden = true;
    if (ok && v) { st.shapes.push({ t: 'texte', x: p[0], y: p[1], txt: v, c: st.coul, z: TAILLES[st.size] }); redraw(); }
  }

  function ui() {
    var t = $('dr-outils'), c = $('dr-couleurs'), z = $('dr-tailles');
    t.innerHTML = OUTILS.map(function (o) { return '<button type="button" data-o="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    c.innerHTML = COULEURS.map(function (o, i) { return '<button type="button" class="co" data-c="' + o[0] + '" aria-label="' + o[1] + '" style="background:' + o[0] + '"></button>'; }).join('');
    z.innerHTML = [0, 1, 2].map(function (i) { return '<button type="button" data-z="' + i + '" aria-label="Épaisseur ' + (i + 1) + '"><i style="height:' + (2 + i * 3) + 'px"></i></button>'; }).join('');
  }
  function majUi() {
    document.querySelectorAll('#dr-outils button').forEach(function (b) { b.classList.toggle('on', b.dataset.o === st.outil); });
    document.querySelectorAll('#dr-couleurs button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === st.coul); });
    document.querySelectorAll('#dr-tailles button').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.z) === st.size); });
  }

  var branche = false;
  function brancher() {
    if (branche) return; branche = true;
    ui();
    var cv = $('dr-cv');
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    $('dr-outils').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && st) { st.outil = b.dataset.o; majUi(); } });
    $('dr-couleurs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && st) { st.coul = b.dataset.c; majUi(); } });
    $('dr-tailles').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && st) { st.size = Number(b.dataset.z); majUi(); } });
    $('dr-undo').addEventListener('click', function () { if (st && st.shapes.length) { st.shapes.pop(); redraw(); } });
    $('dr-clear').addEventListener('click', function () { if (st && st.shapes.length) { st.shapes = []; redraw(); } });
    $('dr-close').addEventListener('click', fermer);
    $('dr-ok').addEventListener('click', enregistrer);
    $('dr-texte-ok').addEventListener('click', function () { validerTexte(true); });
    $('dr-texte-no').addEventListener('click', function () { validerTexte(false); });
    $('dr-texte-in').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); validerTexte(true); } });
  }

  function fermer() {
    if (!st) return;
    $('dr').hidden = true; document.body.classList.remove('dr-ouvert'); st = null;
  }
  function enregistrer() {
    if (!st) return;
    var cb = st.cb, o = st.orig, shapes = st.shapes, w = st.w, h = st.h, img = st.img;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    dessiner(g, shapes, w, h);
    var res = { data: c.toDataURL('image/jpeg', 0.85), w: w, h: h };
    if (shapes.length) { res.orig = o; res.shapes = shapes; }
    fermer();
    cb(res);
  }

  /* im : {data, w, h, orig?, shapes?}  ;  cb(nouvelleImage) */
  function ouvrir(im, cb) {
    brancher();
    var src = im.orig || im.data;
    var img = new Image();
    img.onload = function () {
      var cv = $('dr-cv');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      st = {
        img: img, cv: cv, ctx: cv.getContext('2d'), w: img.naturalWidth, h: img.naturalHeight,
        shapes: JSON.parse(JSON.stringify(im.shapes || [])), orig: src, cb: cb,
        outil: 'forage', coul: '#e11d2e', size: 1, cur: null, drag: false, texteEnCours: null
      };
      $('dr-texte').hidden = true;
      $('dr').hidden = false; document.body.classList.add('dr-ouvert');
      majUi(); redraw();
    };
    img.src = src;
  }

  window.FD_DRAW = { ouvrir: ouvrir };
})();
