/* Éditeur de dessin sur image : tracé de forage, fosses E/S, flèches, texte. */
(function () {
  'use strict';
  var COULEURS = [['#e11d2e', 'Rouge'], ['#1d4ed8', 'Bleu'], ['#f5b800', 'Jaune'], ['#16a34a', 'Vert'], ['#111111', 'Noir'], ['#ffffff', 'Blanc']];
  var TAILLES = [1, 1.8, 3];
  var SONDAGES = (function () { var a = [], i; for (i = 1; i <= 10; i++) a.push('SP' + i); for (i = 1; i <= 4; i++) a.push('SC' + i); return a; })();
  var OUTILS = [['forage', 'Forage'], ['sondage', 'Sondage'], ['echelle', 'Échelle'], ['mesure', 'Mesure'], ['ligne', 'Ligne'], ['fleche', 'Flèche'], ['libre', 'Libre'], ['E', 'Entrée'], ['S', 'Sortie'], ['texte', 'Texte']];

  var $ = function (id) { return document.getElementById(id); };
  var st = null; // état de l'éditeur ouvert

  function lw() { return Math.max(3, st.w / 220) * TAILLES[st.size]; }

  function contraste(c) { return (c === '#ffffff' || c === '#f5b800') ? '#111111' : '#ffffff'; }

  /* Échelle du plan : pixels par mètre, d'après le dernier segment « Échelle » tracé */
  function echelleDe(shapes) {
    var pm = 0;
    shapes.forEach(function (s) {
      if (s.t === 'echelle' && s.m > 0) { var L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L > 0) pm = L / s.m; }
    });
    return pm;
  }
  function fmtM(m) { return (m >= 100 ? String(Math.round(m)) : m.toFixed(1).replace('.', ',')) + ' m'; }

  function dessiner(g, shapes, w, h) {
    var pm = echelleDe(shapes);
    shapes.forEach(function (s) { forme(g, s, w, pm); });
  }

  function etiquette(g, txt, x, y, fs, coul) {
    g.font = '700 ' + fs + 'px Arial, Helvetica, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(3, fs * 0.22);
    g.strokeStyle = contraste(coul) === '#ffffff' ? 'rgba(255,255,255,.95)' : 'rgba(0,0,0,.85)';
    g.strokeText(txt, x, y);
    g.fillStyle = coul; g.fillText(txt, x, y);
  }

  function forme(g, s, w, pm) {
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
    } else if (s.t === 'sond') {
      /* point de sondage : cercle à croix, numéroté S1, S2… */
      var rs = Math.max(12, w / 48) * (0.8 + s.z * 0.2), ls = Math.max(2.5, rs * 0.26);
      g.save();
      g.strokeStyle = contraste(s.c) === '#ffffff' ? 'rgba(255,255,255,.95)' : 'rgba(0,0,0,.85)'; g.lineWidth = ls + Math.max(2, ls * 0.8);
      g.beginPath(); g.arc(s.x, s.y, rs, 0, Math.PI * 2); g.moveTo(s.x - rs * 1.5, s.y); g.lineTo(s.x + rs * 1.5, s.y); g.moveTo(s.x, s.y - rs * 1.5); g.lineTo(s.x, s.y + rs * 1.5); g.stroke();
      g.restore();
      g.strokeStyle = s.c; g.lineWidth = ls;
      g.beginPath(); g.arc(s.x, s.y, rs, 0, Math.PI * 2); g.moveTo(s.x - rs * 1.5, s.y); g.lineTo(s.x + rs * 1.5, s.y); g.moveTo(s.x, s.y - rs * 1.5); g.lineTo(s.x, s.y + rs * 1.5); g.stroke();
      var fsz = Math.round(rs * 1.6);
      g.font = '700 ' + fsz + 'px Arial, Helvetica, sans-serif'; g.textAlign = 'left';
      var nomS = s.lab || 'S' + s.k, tw = g.measureText(nomS).width;
      etiquette(g, nomS, s.x + rs * 1.8 + tw / 2, s.y - rs * 0.9, fsz, s.c);
    } else if (s.t === 'mesure' || s.t === 'echelle') {
      var dxm = s.b[0] - s.a[0], dym = s.b[1] - s.a[1], Lm = Math.hypot(dxm, dym);
      var bm = Math.max(2.5, w / 300) * s.z;
      var tracer = function () {
        g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(s.b[0], s.b[1]);
        if (Lm > 1) { var ux = dxm / Lm, uy = dym / Lm, t = bm * 3.2; [s.a, s.b].forEach(function (q) { g.moveTo(q[0] - uy * t, q[1] + ux * t); g.lineTo(q[0] + uy * t, q[1] - ux * t); }); }
        g.stroke();
      };
      g.save(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = bm + Math.max(2, bm * 0.8); tracer(); g.restore();
      g.strokeStyle = s.c; g.lineWidth = bm; tracer();
      var txtm = s.t === 'echelle' ? (s.m > 0 ? 'Échelle ' + fmtM(s.m) : 'Échelle') : (pm ? fmtM(Lm / pm) : 'échelle ?');
      var fsm = Math.round(w / 30 * (0.8 + s.z * 0.2));
      var nx = -dym / (Lm || 1), ny = dxm / (Lm || 1); if (ny > 0) { nx = -nx; ny = -ny; }
      etiquette(g, txtm, (s.a[0] + s.b[0]) / 2 + nx * fsm * 0.9, (s.a[1] + s.b[1]) / 2 + ny * fsm * 0.9, fsm, s.c);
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
    if (st.cur) forme(g, st.cur, st.w, echelleDe(st.shapes));
    majUi();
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
    if (o === 'sondage') {
      var lab = st.lab;
      st.shapes = st.shapes.filter(function (x) { return !(x.t === 'sond' && x.lab === lab); }); /* un même nom = un seul point : il se déplace */
      st.shapes.push({ t: 'sond', lab: lab, x: p[0], y: p[1], c: st.coul, z: z });
      var pris = {}; st.shapes.forEach(function (x) { if (x.t === 'sond' && x.lab) pris[x.lab] = 1; });
      var i0 = SONDAGES.indexOf(lab), suiv = '';
      for (var n = i0 + 1; n < SONDAGES.length && !suiv; n++) if (SONDAGES[n].slice(0, 2) === lab.slice(0, 2) && !pris[SONDAGES[n]]) suiv = SONDAGES[n];
      if (suiv) st.lab = suiv;
      majUi(); redraw(); return;
    }
    if (o === 'mesure' && !echelleDe(st.shapes)) { astuce("Définis d'abord l'échelle : outil « Échelle », trace un segment dont tu connais la longueur (barre d'échelle de Google Earth, largeur d'une rue…)."); return; }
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
      if (ok && s.t === 'echelle') { st.cur = s; st.attente = s; demanderTexte(true, 'echelle'); redraw(); return; }
      if (ok) st.shapes.push(s);
    }
    redraw();
  }

  var msgT = null;
  function astuce(t) {
    var m = $('dr-msg'); if (!m) return;
    m.textContent = t; m.hidden = !t;
    clearTimeout(msgT); if (t) msgT = setTimeout(function () { m.hidden = true; }, 5000);
  }
  function demanderTexte(p, mode) {
    st.texteEnCours = p;
    var bar = $('dr-texte'); bar.hidden = false;
    var inp = $('dr-texte-in'); inp.value = '';
    inp.placeholder = mode === 'echelle' ? 'Longueur réelle de ce segment, en mètres (ex. 25)' : 'Texte, ex. Ø 160 – 60 ml';
    inp.setAttribute('inputmode', mode === 'echelle' ? 'decimal' : 'text');
    $('dr-texte-ok').textContent = mode === 'echelle' ? 'Valider' : 'Ajouter';
    setTimeout(function () { inp.focus(); }, 30);
  }
  function validerTexte(ok) {
    var p = st.texteEnCours; if (!p) return;
    var v = $('dr-texte-in').value.trim();
    st.texteEnCours = null; $('dr-texte').hidden = true;
    if (st.attente) {
      var sa = st.attente, n = Number(v.replace(',', '.'));
      st.attente = null; st.cur = null;
      if (ok && isFinite(n) && n > 0) { sa.m = n; st.shapes = st.shapes.filter(function (x) { return x.t !== 'echelle'; }); st.shapes.push(sa); astuce('Échelle réglée. Avec « Mesure », trace un segment : sa longueur s\'affiche.'); }
      else if (ok) astuce('Écris une longueur en mètres, par exemple 25.');
      redraw(); return;
    }
    if (ok && v) { st.shapes.push({ t: 'texte', x: p[0], y: p[1], txt: v, c: st.coul, z: TAILLES[st.size] }); redraw(); }
  }

  function ui() {
    var t = $('dr-outils'), c = $('dr-couleurs'), z = $('dr-tailles');
    t.innerHTML = OUTILS.map(function (o) { return '<button type="button" data-o="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    c.innerHTML = COULEURS.map(function (o, i) { return '<button type="button" class="co" data-c="' + o[0] + '" aria-label="' + o[1] + '" style="background:' + o[0] + '"></button>'; }).join('');
    $('dr-sond').innerHTML = SONDAGES.map(function (l) { return '<button type="button" data-l="' + l + '">' + l + '</button>'; }).join('');
    z.innerHTML = [0, 1, 2].map(function (i) { return '<button type="button" data-z="' + i + '" aria-label="Épaisseur ' + (i + 1) + '"><i style="height:' + (2 + i * 3) + 'px"></i></button>'; }).join('');
  }
  function majUi() {
    document.querySelectorAll('#dr-outils button').forEach(function (b) { b.classList.toggle('on', b.dataset.o === st.outil); });
    document.querySelectorAll('#dr-couleurs button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === st.coul); });
    var pris = {}; st.shapes.forEach(function (x) { if (x.t === 'sond' && x.lab) pris[x.lab] = 1; });
    $('dr-sond').hidden = st.outil !== 'sondage';
    document.querySelectorAll('#dr-sond button').forEach(function (b) { b.classList.toggle('on', b.dataset.l === st.lab); b.classList.toggle('pris', !!pris[b.dataset.l]); });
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
    $('dr-outils').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !st) return;
      st.outil = b.dataset.o; majUi();
      if (st.outil === 'sondage') astuce('Choisis le sondage (SP = pressiométrique, SC = carotté), puis touche le plan. Un nom déjà posé se déplace.');
      else if (st.outil === 'echelle') astuce("Trace un segment dont tu connais la longueur réelle, puis indique-la en mètres.");
      else if (st.outil === 'mesure') astuce(echelleDe(st.shapes) ? 'Trace un segment : sa longueur s\'affiche.' : "Commence par l'outil « Échelle » pour régler l'échelle du plan.");
      else astuce('');
    });
    $('dr-sond').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && st) { st.lab = b.dataset.l; majUi(); } });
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
    $('dr').hidden = true; document.body.classList.remove('dr-ouvert'); st = null; astuce('');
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
        outil: 'forage', lab: 'SP1', coul: '#e11d2e', size: 1, cur: null, drag: false, texteEnCours: null
      };
      $('dr-texte').hidden = true; astuce('');
      $('dr').hidden = false; document.body.classList.add('dr-ouvert');
      majUi(); redraw();
    };
    img.src = src;
  }

  window.FD_DRAW = { ouvrir: ouvrir };
})();
