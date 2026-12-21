/* Écran de signature au doigt. FD_SIGN.ouvrir({titre, nom}, cb) ; cb(null) si annulé, cb({data,w,h,nom}) sinon. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var st = null, branche = false;
  var CW = 1000, CH = 400;

  function pos(e) {
    var r = st.cv.getBoundingClientRect();
    return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height];
  }
  function trait(a, b) {
    var g = st.g; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  function bas(e) {
    if (!st) return; e.preventDefault();
    try { st.cv.setPointerCapture(e.pointerId); } catch (x) {}
    st.dernier = pos(e); st.drag = true; st.vide = false;
    st.g.beginPath(); st.g.arc(st.dernier[0], st.dernier[1], st.g.lineWidth / 2, 0, 7); st.g.fill();
    $('sg-hint').hidden = true; $('sg-msg').textContent = '';
  }
  function bouge(e) {
    if (!st || !st.drag) return; e.preventDefault();
    var p = pos(e); trait(st.dernier, p); st.dernier = p;
  }
  function haut() { if (st) st.drag = false; }

  function effacer() {
    st.g.clearRect(0, 0, CW, CH); st.vide = true; $('sg-hint').hidden = false;
  }
  function fermer() { $('sg').hidden = true; document.body.classList.remove('dr-ouvert'); }
  function annuler() { if (!st) return; var cb = st.cb; st = null; fermer(); cb(null); }
  function valider() {
    if (!st) return;
    var cb = st.cb, nom = $('sg-nom').value.trim();
    if (st.vide) { $('sg-msg').textContent = 'Signe d\u2019abord dans le cadre.'; return; }
    var d = st.g.getImageData(0, 0, CW, CH).data, x0 = CW, y0 = CH, x1 = 0, y1 = 0;
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      if (d[(y * CW + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    var m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(CW - 1, x1 + m); y1 = Math.min(CH - 1, y1 + m);
    var w = x1 - x0 + 1, h = y1 - y0 + 1;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(st.cv, x0, y0, w, h, 0, 0, w, h);
    st = null; fermer();
    cb({ data: c.toDataURL('image/png'), w: w, h: h, nom: nom });
  }
  function brancher() {
    if (branche) return; branche = true;
    var cv = $('sg-cv');
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge);
    cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut);
    $('sg-clear').addEventListener('click', function () { if (st) { effacer(); $('sg-msg').textContent = ''; } });
    $('sg-close').addEventListener('click', annuler);
    $('sg-ok').addEventListener('click', valider);
  }
  function ouvrir(opt, cb) {
    brancher();
    var cv = $('sg-cv'); cv.width = CW; cv.height = CH;
    var g = cv.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#111'; g.fillStyle = '#111';
    st = { cv: cv, g: g, cb: cb, vide: true, drag: false, dernier: null };
    $('sg-titre').textContent = opt.titre || 'Signature';
    $('sg-nom').value = opt.nom || '';
    $('sg-msg').textContent = '';
    $('sg-hint').hidden = false;
    g.clearRect(0, 0, CW, CH);
    $('sg').hidden = false; document.body.classList.add('dr-ouvert');
  }
  window.FD_SIGN = { ouvrir: ouvrir };
})();
