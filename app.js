(function () {
  'use strict';
  var CAT_G = window.CATALOGUE || [];
  var CAT_P = window.CATALOGUE_PRIVE || [];
  var FP = window.FD_PDF_PRIVE;
  var ENE = window.CATALOGUE_ENEDIS || { forage: { rows: [] }, detection: { rows: [] } };
  var F = window.FD_PDF;
  var FE = window.FD_ENE;
  var KEY = 'fd-grdf-devis-v1';
  var KEY_CUR = 'fd-grdf-cur';
  var VUES = ['accueil', 'devis', 'bilan', 'editeur', 'entreprise', 'tarifs', 'clients'];
  var ONGLET_NAV = { accueil: 'accueil', devis: 'devis', bilan: 'bilan', editeur: 'devis', entreprise: 'entreprise', tarifs: 'entreprise', clients: 'entreprise' };

  /* Barème ENEDIS à plat : feuille Forage puis feuille Détection */
  var CAT_E = (function () {
    var out = [];
    [['forage', 'Forage · série '], ['detection', 'Détection · série ']].forEach(function (p) {
      var S = ENE[p[0]];
      if (!S || !S.rows) return;
      out.push({ k: 'bord', t: p[1] + S.serie });
      var par = '';
      S.rows.forEach(function (r) {
        if (r.k === 'h1') { par = ''; out.push({ k: 'chap', t: r.t, n: '' }); }
        else if (r.k === 'h2') { par = ''; out.push({ k: 'sub', t: r.t, n: '' }); }
        else if (r.k === 'h3') { par = r.t; out.push({ k: 'zone', t: r.t }); }
        else if (r.k === 'item') out.push({ k: 'item', code: r.code, t: r.t, u: r.u, p: null, pts: r.pts, adm: !!r.adm, ch: '', par: par });
      });
    });
    return out;
  })();

  var E_DEFAUT = {
    salut: 'Monsieur, bonjour',
    intro: 'Suite à votre demande, vous trouverez ci-dessous une estimation de coût :',
    nb1: 'de 1', objet: 'étude de faisabilité', nb2: 'de 1', diam: 'PEHD Ø 160 mm', longueur: 60,
    cloture: "Je reste disponible pour toute information complémentaire et reste dans l'attente de votre bon de commande.",
    imgTitre: 'Vue du projet de forage', charge: 'VIDONI Yoann', chargeCl: '', zone: 'HZU', prixForage: 0.98, prixDetection: 1.1
  };
  var PRIX_ZONE = { AFC: { HZU: 0.98, EZU: 1.03 }, AUVERGNE: { HZU: 0.98, EZU: 1.03 }, CVL: { HZU: 0.98, EZU: 1.03 }, PDL: { HZU: 0.98, EZU: 1.03 } };
  function prixZone(q, z) { return (PRIX_ZONE[regionDe(q)] || PRIX_ZONE.AFC)[z]; }
  function majHintZone() {
    var h = $('e-hint-zone'); if (!h || !cur) return;
    h.textContent = 'HZU : ' + decStr(PRIX_ZONE.AFC.HZU) + '. EZU : ' + decStr(PRIX_ZONE.AFC.EZU) + '.';
  }
  var NB = ['de 1', 'de 2', 'de 3', 'de 4', 'de 5', 'de 6', 'de 7', 'de 8', 'de 9', 'de 10'];
  var OPTS = {
    salut: ['Monsieur, bonjour', 'Madame, bonjour'],
    intro: ['Suite à votre demande, vous trouverez ci-dessous une estimation de coût :', 'Suite à notre intervention, vous trouverez ci-dessous le relevé :'],
    nb1: NB, nb2: NB,
    objet: ['forage dirigé', 'forages dirigés', 'étude de faisabilité', 'rdv de faisabilité'],
    diam: ['PEHD Ø 160 mm', 'PEHD Ø 180 mm', 'PEHD Ø 225 mm'],
    cloture: ["Je reste disponible pour toute information complémentaire et reste dans l'attente de votre bon de commande.", "Je reste disponible pour toute question complémentaire et reste dans l'attente de votre FSS."],
    imgTitre: ['Vue du projet de forage', 'Vue projet de forage', 'Vue du forage'],
    charge: ['MATHET Yannick', 'FROGER Thibault', 'VIDONI Yoann'],
    zone: ['HZU', 'EZU']
  };
  var NUM_E = { longueur: 1, prixForage: 1, prixDetection: 1 };

  /* ---------- Tarifs modifiables ---------- */
  var KEY_T = 'fd-tarifs-v1';
  var T = { zones: {}, det: null, reval: {}, grdf: {}, pts: {} };
  var tMod = 'grdf', tRech = '', tReset = 0;
  function tNum(v) { var n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return v !== '' && isFinite(n) && n >= 0 ? n : null; }
  function tPct(rate) { return (Math.round((rate - 1) * 10000) / 100).toFixed(2).replace('.', ','); }
  function tValide(x) {
    var t = { zones: {}, det: null, reval: {}, grdf: {}, pts: {}, prive: {} };
    if (!x || typeof x !== 'object') return t;
    ['HZU', 'EZU'].forEach(function (z) { var n = x.zones && tNum(x.zones[z]); if (n != null && n > 0) t.zones[z] = n; });
    var d = tNum(x.det); if (d != null && d > 0) t.det = d;
    ['reval', 'grdf', 'pts', 'prive'].forEach(function (k) {
      if (!x[k] || typeof x[k] !== 'object') return;
      Object.keys(x[k]).slice(0, 2000).forEach(function (c) { var n = tNum(x[k][c]); if (n != null && (k !== 'reval' || (n >= 0.5 && n <= 2))) t[k][String(c).slice(0, 40)] = n; });
    });
    return t;
  }
  function chargerTarifs() { try { T = tValide(JSON.parse(localStorage.getItem(KEY_T) || '{}')); } catch (e) { T = tValide(null); } appliquerTarifs(); }
  function sauverTarifs() { try { localStorage.setItem(KEY_T, JSON.stringify(T)); } catch (e) {} }
  function appliquerTarifs() {
    CAT_G.forEach(function (r) {
      if (r.k !== 'item' || r.p == null && r._p0 == null) return;
      if (r._p0 === undefined) r._p0 = r.p;
      r.p = T.grdf[r.code] != null ? T.grdf[r.code] : r._p0;
    });
    CAT_P.forEach(function (r) {
      if (r.k !== 'item' || r.p == null && r._p0 == null) return;
      if (r._p0 === undefined) r._p0 = r.p;
      r.p = T.prive[r.code] != null ? T.prive[r.code] : r._p0;
    });
    function pts(r) {
      if (r.k !== 'item' || r.pts == null && r._0 == null) return;
      if (r._0 === undefined) r._0 = r.pts;
      r.pts = T.pts[r.code] != null ? T.pts[r.code] : r._0;
    }
    ['forage', 'detection'].forEach(function (k) {
      if (!ENE[k] || !ENE[k].rows) return;
      ENE[k].rows.forEach(function (r) {
        pts(r);
        if (r.k === 'reval') {
          if (r._r0 === undefined) { r._r0 = r.rate; r._t0 = r.t; }
          var v = T.reval[k + '|' + r.g];
          r.rate = v != null ? v : r._r0;
          r.t = v != null ? r._t0.replace(/à\s*[\d,.]+\s*%/, 'à ' + tPct(r.rate) + ' %') : r._t0;
        }
      });
    });
    CAT_E.forEach(pts);
    var hz = T.zones.HZU != null ? T.zones.HZU : 0.98, ez = T.zones.EZU != null ? T.zones.EZU : 1.03;
    Object.keys(PRIX_ZONE).forEach(function (r) { PRIX_ZONE[r].HZU = hz; PRIX_ZONE[r].EZU = ez; });
    E_DEFAUT.prixForage = hz;
    E_DEFAUT.prixDetection = T.det != null ? T.det : 1.1;
    built = '';
  }
  function tMsg(t, err) { var m = $('t-msg'); m.textContent = t || ''; m.hidden = !t; m.classList.toggle('err', !!err); }
  function renderTarifs() {
    $('t-hzu').value = decStr(PRIX_ZONE.AFC.HZU); $('t-ezu').value = decStr(PRIX_ZONE.AFC.EZU); $('t-det').value = decStr(E_DEFAUT.prixDetection);
    var rv = $('t-reval'); rv.textContent = '';
    ['forage', 'detection'].forEach(function (k) {
      if (!ENE[k] || !ENE[k].rows) return;
      var tete = {}, last = '', ordre = [];
      ENE[k].rows.forEach(function (r) {
        if (r.k === 'h1' || r.k === 'h2') last = r.t;
        else if (r.k === 'item' && tete[r.g] === undefined) tete[r.g] = last;
        else if (r.k === 'reval') ordre.push(r);
      });
      ordre.forEach(function (r) {
        var c = el('div', 'champ'); c.style.marginBottom = '10px';
        var lb = el('label', '', (k === 'forage' ? 'Forage' : 'Détection') + ' · ' + String(tete[r.g] || '').toLowerCase().replace(/^./, function (m) { return m.toUpperCase(); }).replace(/\bpe\b/, 'PE') + ' (%)');
        var id = 't-rv-' + k + r.g; lb.htmlFor = id;
        var inp = el('input'); inp.id = id; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.dataset.rv = k + '|' + r.g; inp.value = tPct(r.rate);
        c.appendChild(lb); c.appendChild(inp); rv.appendChild(c);
      });
    });
    var mod = $('t-mod'); mod.textContent = '';
    [['grdf', 'GRDF - AURA (€)'], ['ene', 'ENEDIS (points)'], ['prive', 'Entreprises privées (€)']].forEach(function (s) {
      var b = el('button', 'chip' + (tMod === s[0] ? ' on' : ''), s[1]); b.type = 'button'; b.dataset.tm = s[0]; mod.appendChild(b);
    });
    renderTarifsListe();
  }
  function tEuro() { return tMod === 'grdf' || tMod === 'prive'; }
  function tCat() { return tMod === 'grdf' ? CAT_G : tMod === 'prive' ? CAT_P : CAT_E; }
  function tBag() { return tMod === 'grdf' ? T.grdf : tMod === 'prive' ? T.prive : T.pts; }
  function renderTarifsListe() {
    var host = $('t-liste'); host.textContent = '';
    var rows = tCat().filter(function (r) { return r.k === 'item' && (tEuro() ? r._p0 != null : r._0 != null); });
    var mots = norm(tRech.trim()).split(/\s+/).filter(Boolean);
    var vus = rows.filter(function (r) { var hay = norm(r.code + ' ' + r.t); return mots.every(function (m) { return hay.indexOf(m) >= 0; }); });
    var max = mots.length ? 80 : 40;
    vus.slice(0, max).forEach(function (r) {
      var mod = tBag()[r.code] != null;
      var d = el('div', 'ligne t-lig' + (mod ? ' t-mod' : ''));
      var info = el('div', 'info'); info.appendChild(el('div', 'lib', r.t));
      var orig = tEuro() ? r._p0 : r._0;
      info.appendChild(el('div', 'meta', (r.num || r.code) + ' · ' + (r.u || '') + ' · origine ' + n2(orig) + (tEuro() ? ' €' : ' pts')));
      d.appendChild(info);
      var inp = el('input'); inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.dataset.tc = r.code;
      inp.setAttribute('aria-label', (tEuro() ? 'Prix en euros, ' : 'Points, ') + r.t);
      inp.value = decStr(tEuro() ? r.p : r.pts); d.appendChild(inp);
      host.appendChild(d);
    });
    if (!vus.length) host.appendChild(el('p', 'vide', 'Aucun poste ne correspond.'));
    else if (vus.length > max) host.appendChild(el('p', 'vide', vus.length - max + ' autres postes : affine la recherche pour les voir.'));
  }
  function tSaisie(e) {
    var t = e.target;
    if (t.id === 't-rech') { tRech = t.value; renderTarifsListe(); return; }
    var v = tNum(t.value);
    if (t.dataset.tz) {
      if (v == null || v <= 0) return;
      if (t.dataset.tz === 'DET') T.det = v; else T.zones[t.dataset.tz] = v;
    } else if (t.dataset.rv) {
      if (v == null) return;
      var rate = 1 + v / 100; if (rate < 0.5 || rate > 2) return;
      T.reval[t.dataset.rv] = rate;
    } else if (t.dataset.tc) {
      var bag = tBag(), r = tCat().filter(function (x) { return x.code === t.dataset.tc; })[0];
      if (!r) return;
      var o = tEuro() ? r._p0 : r._0;
      if (v == null) { if (t.value === '') delete bag[t.dataset.tc]; else return; }
      else if (v === o) delete bag[t.dataset.tc]; else bag[t.dataset.tc] = v;
      t.closest('.t-lig').classList.toggle('t-mod', bag[t.dataset.tc] != null);
    } else return;
    appliquerTarifs(); sauverTarifs(); tMsg('Tarif enregistré.');
  }
  function tClic(e) {
    var m = e.target.closest('[data-tm]');
    if (m) { tMod = m.dataset.tm; tRech = ''; $('t-rech').value = ''; renderTarifs(); return; }
    if (e.target.closest('#t-reset')) {
      var b = $('t-reset');
      if (!tReset) { tReset = setTimeout(function () { tReset = 0; b.textContent = "Rétablir les tarifs d'origine"; }, 4000); b.textContent = 'Toucher encore pour confirmer'; return; }
      clearTimeout(tReset); tReset = 0; b.textContent = "Rétablir les tarifs d'origine";
      T = tValide(null); appliquerTarifs(); sauverTarifs(); renderTarifs(); tMsg("Tarifs d'origine rétablis.");
    }
  }

  /* ---------- Chargés d'affaires ---------- */
  /* « Chargé d'affaires » sous le n° d'affaire : champ libre (chargeCl).
     « Chargé d'affaires For-Drill » au-dessus du tableau : Yoann, Yannick ou Thibault (charge). */
  function nomUsuel(c) {
    if (!c) return '';
    var m = String(c).split(' ');
    if (OPTS.charge.indexOf(c) >= 0 && m.length > 1) { var p = m.pop(); m.unshift(p); return m.join(' '); }
    return c;
  }
  function dansListe(c) {
    var cle = function (x) { return String(x || '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' '); };
    var r = ''; OPTS.charge.forEach(function (o) { if (cle(o) === cle(c)) r = o; });
    return r;
  }

  /* ---------- Photos du chantier (annexe du PDF) ---------- */
  var MAX_PHOTOS = 6;
  function phMsg(t) { var m = $('ph-msg'); m.textContent = t; m.hidden = !t; }
  function renderPhotos() {
    var host = $('photos-liste'); host.textContent = '';
    var l = (cur && cur.photos) || [];
    l.forEach(function (p, i) {
      var f = el('figure', 'ph');
      var im = document.createElement('img'); im.src = p.data; im.alt = 'Photo ' + (i + 1); f.appendChild(im);
      var inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 60; inp.placeholder = 'Légende (facultatif)'; inp.value = p.leg || '';
      inp.dataset.phLeg = String(i); inp.setAttribute('aria-label', 'Légende de la photo ' + (i + 1)); f.appendChild(inp);
      var b = el('button', 'devis-sup', 'Retirer'); b.type = 'button'; b.dataset.phSup = String(i); f.appendChild(b);
      host.appendChild(f);
    });
    $('ph-n').textContent = l.length ? '(' + l.length + '/' + MAX_PHOTOS + ')' : '';
    $('ph-pdf').checked = !cur || cur.photosPdf !== false;
    $('ph-pdf-ligne').hidden = !l.length;
  }
  function lirePhotos(files) {
    phMsg('');
    var q = cur; if (!q) return;
    var liste = Array.prototype.slice.call(files || []);
    q.photos = q.photos || [];
    var place = MAX_PHOTOS - q.photos.length;
    if (place <= 0) { phMsg('6 photos au maximum : retire-en une pour en ajouter.'); return; }
    if (liste.length > place) { phMsg('Seules les ' + place + ' premières photos ont été ajoutées (6 au maximum).'); liste = liste.slice(0, place); }
    (function suite(i) {
      if (i >= liste.length) { if (cur === q) renderPhotos(); saveNow(); return; }
      var url = URL.createObjectURL(liste[i]), img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1100 / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        q.photos.push({ data: c.toDataURL('image/jpeg', 0.72), w: c.width, h: c.height, leg: '' });
        suite(i + 1);
      };
      img.onerror = function () { URL.revokeObjectURL(url); suite(i + 1); };
      img.src = url;
    })(0);
  }

  /* ---------- Devis envoyés : rappel et relance ---------- */
  var JOURS_RELANCE = 15;
  function poserStatut(q, s) { q.statut = s; if (s === 'envoye') q.envoyeLe = Date.now(); }
  function joursEnvoye(q) { var t = q.envoyeLe || q.updated || 0; return t ? Math.floor((Date.now() - t) / 86400000) : 0; }
  function majRelances() {
    var bloc = $('relance-accueil'); if (!bloc) return;
    var l = quotes.filter(function (q) { return statutDe(q) === 'envoye' && joursEnvoye(q) >= JOURS_RELANCE; })
      .sort(function (a, b) { return (a.envoyeLe || a.updated || 0) - (b.envoyeLe || b.updated || 0); });
    bloc.hidden = !l.length;
    var ul = $('relance-liste'); ul.textContent = '';
    if (!l.length) return;
    $('relance-txt').textContent = l.length + (l.length > 1 ? ' devis envoyés' : ' devis envoyé') + ' depuis plus de ' + JOURS_RELANCE + ' jours, sans réponse notée. Touche un devis pour le passer en Accepté ou Refusé, ou « Relancer » pour préparer le mail.';
    l.slice(0, 5).forEach(function (q) {
      var li = ligneDevis(q, false);
      var s = li.querySelector('.s'); if (s) s.appendChild(document.createTextNode(' · envoyé il y a ' + joursEnvoye(q) + ' j'));
      var ac = el('div', 'devis-acts'), b = el('button', 'devis-sup', 'Relancer'); b.type = 'button';
      b.addEventListener('click', function () { relancer(q); });
      ac.appendChild(b); li.appendChild(ac); ul.appendChild(li);
    });
    if (l.length > 5) { var m = el('li', 'vide', 'et ' + (l.length - 5) + ' autre' + (l.length - 5 > 1 ? 's' : '') + ' : voir la liste Devis, filtre « Envoyé ».'); ul.appendChild(m); }
  }
  function relancer(q) {
    ouvrir(q, 'recap');
    var ref = [];
    if (cur.affaire) ref.push('affaire ' + cur.affaire);
    if (cur.commande && model === 'grdf') ref.push('commande ' + cur.commande);
    if (cur.lieu) ref.push((model === 'enedis' ? 'commune : ' : 'lieu : ') + cur.lieu);
    var def = mailCorpsDefaut().split('\n'), i = def.indexOf('Cordialement,');
    var corps = ['Bonjour,', '', "Je me permets de revenir vers vous au sujet de l'estimation envoyée il y a " + joursEnvoye(q) + ' jours' + (ref.length ? ' (' + ref.join(', ') + ')' : '') + '.', 'Avez-vous pu en prendre connaissance ? Je reste à votre disposition pour toute précision.', ''].concat(i >= 0 ? def.slice(i) : ['Cordialement,']);
    cur.mail = cur.mail || {};
    cur.mail.objet = 'Relance - ' + mailObjetDefaut(); cur.mail.corps = corps.join('\n');
    renderMail(); saveSoon();
    mailMsg('Message de relance prêt. Télécharge le PDF, joins-le dans ta messagerie, puis envoie.');
  }

  /* ---------- Fiches clients ---------- */
  var KEY_CL = 'fd-clients-v1', clients = [], clEdit = null;
  function clientValide(c) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id || typeof c.nom !== 'string' || !c.nom.trim()) return null;
    return { id: c.id.slice(0, 40), nom: c.nom.trim().slice(0, 80), charge: String(c.charge || '').trim().slice(0, 80), mail: String(c.mail || '').trim().slice(0, 120), tel: String(c.tel || '').trim().slice(0, 30) };
  }
  function chargerClients() {
    try { var l = JSON.parse(localStorage.getItem(KEY_CL) || '[]'); clients = (Array.isArray(l) ? l : []).map(clientValide).filter(Boolean).slice(0, 200); } catch (e) { clients = []; }
  }
  function sauverClients() { try { localStorage.setItem(KEY_CL, JSON.stringify(clients)); } catch (e) {} }
  function clientsTries() { return clients.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }); }
  function remplirClients() {
    var s = $('f-client'), v = s.value; s.textContent = '';
    [{ id: '', nom: '— Aucun —' }].concat(clientsTries(), [{ id: '__libre', nom: '✎ Saisie libre…' }]).forEach(function (c) { var o = document.createElement('option'); o.value = c.id; o.textContent = c.nom; s.appendChild(o); });
    s.value = v === '__libre' || clients.some(function (c) { return c.id === v; }) ? v : '';
  }
  function majClientInfo() {
    var p = $('f-client-info'), c = clients.filter(function (x) { return x.id === $('f-client').value; })[0];
    p.textContent = '';
    if ($('f-client').value === '__libre') { p.hidden = true; return; }
    if (!clients.length) { p.textContent = 'Aucune fiche client : ajoutes-en dans Entreprise › Fiches clients.'; p.hidden = false; return; }
    if (!c) { p.hidden = true; return; }
    var t = [];
    if (c.charge) t.push(c.charge);
    if (c.mail) t.push(c.mail);
    p.appendChild(document.createTextNode(t.join(' · ') + (t.length && c.tel ? ' · ' : '')));
    if (c.tel) { var a = document.createElement('a'); a.href = 'tel:' + c.tel.replace(/[^\d+]/g, ''); a.textContent = c.tel; p.appendChild(a); }
    p.hidden = !t.length && !c.tel;
  }
  function clMsg(t) { var m = $('cl-msg'); m.textContent = t; m.hidden = !t; }
  function renderClients() {
    var ul = $('cl-liste'); ul.textContent = '';
    $('cl-vide').hidden = clients.length > 0;
    clientsTries().forEach(function (c) {
      var li = el('li'); li.appendChild(el('div', 'nom', c.nom));
      var det = [c.charge, c.mail, c.tel].filter(Boolean).join(' · ');
      if (det) li.appendChild(el('div', 'det', det));
      var ac = el('div', 'acts');
      var m = el('button', 'btn sec petit', 'Modifier'); m.type = 'button'; m.dataset.clMod = c.id;
      var d = el('button', 'btn sec petit', 'Supprimer'); d.type = 'button'; d.dataset.clSup = c.id;
      ac.appendChild(m); ac.appendChild(d); li.appendChild(ac); ul.appendChild(li);
    });
  }
  function clForm(c) {
    clEdit = c ? c.id : null;
    $('cl-nom').value = c ? c.nom : ''; $('cl-charge').value = c ? c.charge : ''; $('cl-mail').value = c ? c.mail : ''; $('cl-tel').value = c ? c.tel : '';
    $('cl-titre').textContent = c ? 'Modifier le client' : 'Nouveau client';
    $('cl-enreg').textContent = c ? 'Mettre à jour' : 'Enregistrer';
    $('cl-annule').hidden = !c;
  }
  function brancherPlus() {
    ['ph-cam', 'ph-gal'].forEach(function (id) { $(id).addEventListener('change', function (e) { lirePhotos(e.target.files); e.target.value = ''; }); });
    $('photos-liste').addEventListener('input', function (e) {
      var i = e.target.dataset && e.target.dataset.phLeg; if (i == null || !cur || !cur.photos || !cur.photos[Number(i)]) return;
      cur.photos[Number(i)].leg = e.target.value; saveSoon();
    });
    $('photos-liste').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ph-sup]'); if (!b || !cur || !cur.photos) return;
      cur.photos.splice(Number(b.dataset.phSup), 1); phMsg(''); renderPhotos(); saveNow();
    });
    $('ph-pdf').addEventListener('change', function (e) { if (!cur) return; if (e.target.checked) delete cur.photosPdf; else cur.photosPdf = false; saveSoon(); });
    $('f-client').addEventListener('change', function (e) {
      if (!cur) return;
      var libre = e.target.value === '__libre', L = $('f-clientLibre');
      L.hidden = !libre;
      if (libre) { delete cur.clientId; L.value = cur.clientNom || ''; L.focus(); } else delete cur.clientNom;
      var c = clients.filter(function (x) { return x.id === e.target.value; })[0];
      if (c) cur.clientId = c.id; else delete cur.clientId;
      if (c && c.charge) {
        if (model === 'enedis') { cur.e.chargeCl = c.charge; $('e-chargecl').value = c.charge; }
        else { cur.chargeCl = c.charge; $('f-chargeCl').value = c.charge; }
      }
      if (c && c.mail) { cur.mail = cur.mail || {}; cur.mail.to = c.mail; }
      majClientInfo(); saveSoon();
    });
    $('f-clientLibre').addEventListener('input', function (e) {
      if (!cur) return;
      var t = e.target.value.slice(0, 120);
      if (t.trim()) cur.clientNom = t; else delete cur.clientNom;
      saveSoon();
    });
    $('cl-enreg').addEventListener('click', function () {
      var c = clientValide({ id: clEdit || 'c' + Date.now().toString(36), nom: $('cl-nom').value, charge: $('cl-charge').value, mail: $('cl-mail').value, tel: $('cl-tel').value });
      if (!c) { clMsg('Écris au moins le nom du client.'); return; }
      if (c.mail && !emailOk(c.mail)) { clMsg("Cette adresse e-mail n'a pas l'air valide."); return; }
      var i = -1; clients.forEach(function (o, k) { if (o.id === c.id) i = k; });
      if (i >= 0) clients[i] = c; else clients.push(c);
      sauverClients(); remplirClients(); renderClients(); clForm(null);
      clMsg(i >= 0 ? 'Client mis à jour.' : 'Client enregistré.');
    });
    $('cl-annule').addEventListener('click', function () { clForm(null); clMsg(''); });
    var tSup = null;
    $('cl-liste').addEventListener('click', function (e) {
      var m = e.target.closest('[data-cl-mod]'), d = e.target.closest('[data-cl-sup]');
      if (m) { var c = clients.filter(function (x) { return x.id === m.dataset.clMod; })[0]; if (c) { clForm(c); clMsg(''); $('cl-nom').focus(); } return; }
      if (d) {
        if (!d.classList.contains('conf')) {
          d.classList.add('conf'); d.textContent = 'Confirmer';
          clearTimeout(tSup); tSup = setTimeout(function () { d.classList.remove('conf'); d.textContent = 'Supprimer'; }, 4000);
          return;
        }
        clients = clients.filter(function (x) { return x.id !== d.dataset.clSup; });
        sauverClients(); remplirClients(); renderClients(); if (clEdit === d.dataset.clSup) clForm(null); clMsg('Client supprimé. Les devis déjà faits gardent leurs informations.');
      }
    });
  }

  var quotes = [];
  var cur = null;
  var tab = 'infos';
  var dl = null;
  var saveTimer = null;
  var chapitres = [];
  var byCode = {};
  var model = 'grdf';
  var CAT = CAT_G;
  var built = '';

  var STATUTS = [['brouillon', 'Brouillon'], ['envoye', 'Envoyé'], ['accepte', 'Accepté'], ['refuse', 'Refusé']];
  var KEY_FAV = 'fd-fav-v1', KEY_EXPORT = 'fd-last-export';
  var favs = {}, favMode = false, listeFiltre = '', listeRech = '';
  function statutDe(q) { return q && STATUTS.some(function (s) { return s[0] === q.statut; }) ? q.statut : 'brouillon'; }
  function libStatut(q) { return STATUTS.filter(function (s) { return s[0] === statutDe(q); })[0][1]; }
  function chargerFavs() { try { var l = JSON.parse(localStorage.getItem(KEY_FAV) || '[]'); favs = {}; (Array.isArray(l) ? l : []).forEach(function (c) { favs[String(c)] = 1; }); } catch (e) { favs = {}; } }
  function sauverFavs() { try { localStorage.setItem(KEY_FAV, JSON.stringify(Object.keys(favs))); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function euro(n) { return F.fmt(n) + ' €'; }
  function n2(n) { return Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, ' '); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function norm(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function regionDe(q) { return q && (q.region === 'AUVERGNE' || q.region === 'CVL' || q.region === 'PDL') ? q.region : 'AFC'; }
  function libModele(q) { var m = modeleDe(q); return m === 'enedis' ? 'ENEDIS - ' + regionDe(q) : m === 'prive' ? 'Entreprises privées' : 'GRDF - AURA'; }
  function modeleDe(q) { return q && q.model === 'enedis' ? 'enedis' : q && q.model === 'prive' ? 'prive' : 'grdf'; }
  function decStr(v) { return v == null || v === '' ? '' : String(v).replace('.', ','); }

  /* ---------- Stockage ---------- */
  function loadAll() {
    try { quotes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { quotes = []; }
    if (!Array.isArray(quotes)) quotes = [];
  }
  var dirty = false;
  function saveNow() {
    dirty = false;
    if (!cur) return;
    cur.updated = Date.now();
    if (quotes.indexOf(cur) < 0) quotes.unshift(cur);
    try {
      localStorage.setItem(KEY, JSON.stringify(quotes));
      localStorage.setItem(KEY_CUR, cur.id);
      showStockMsg('');
    } catch (e) {
      showStockMsg("Le téléphone n'a plus de place pour enregistrer ce devis. Supprime d'anciens devis ou retire des images.");
    }
  }
  function saveSoon() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }
  function showStockMsg(t) {
    var m = $('msg-stock');
    m.textContent = t; m.hidden = !t;
  }

  /* ---------- Devis ---------- */
  function prochainNum() {
    var an = today().slice(0, 4), max = 0;
    quotes.forEach(function (q) {
      var m = /^FD-(\d{4})-(\d+)$/.exec(String(q.num || ''));
      if (m && m[1] === an && Number(m[2]) > max) max = Number(m[2]);
    });
    return 'FD-' + an + '-' + String(max + 1).padStart(3, '0');
  }
  function newQuote(m, region) {
    var q = { id: Date.now().toString(36), model: m, commande: '', affaire: '', charge: 'VIDONI Yoann', chargeCl: '', lieu: '', date: today(), qty: {}, imgs: [null, null], updated: Date.now(), num: prochainNum() };
    if (m === 'prive') { q.intitule = ''; q.clAdr = ''; }
    if (m === 'enedis') { q.e = JSON.parse(JSON.stringify(E_DEFAUT)); q.region = region === 'AUVERGNE' || region === 'CVL' || region === 'PDL' ? region : 'AFC'; }
    return q;
  }
  function titre(q) {
    if (q.affaire) return 'Affaire ' + q.affaire;
    if (q.lieu) return q.lieu;
    return 'Devis sans nom';
  }
  function sousTitre(q) {
    var p = []; if (q.num) p.push(q.num); p.push(libModele(q));
    if (q.affaire && q.lieu) p.push(q.lieu);
    p.push(F.fmtDate(q.date));
    return p.join(' · ');
  }
  function calc(q) {
    if (modeleDe(q) === 'enedis') {
      var t = FE.totals(q, ENE);
      return { total: t.total, lines: t.lines };
    }
    if (modeleDe(q) === 'prive') { var s = FP.calculer(q, CAT_P); return { total: s.ht, lines: s.lines }; }
    return F.selectedTotal(q, CAT_G);
  }

  /* ---------- Navigation ---------- */
  function montrer(nom) {
    if (VUES.indexOf(nom) < 0) nom = 'accueil';
    if (nom === 'editeur' && !cur) nom = 'devis';
    if (dirty) { clearTimeout(saveTimer); saveNow(); }
    VUES.forEach(function (v) { $('v-' + v).classList.toggle('actif', v === nom); });
    document.querySelectorAll('.nav button').forEach(function (b) {
      if (b.dataset.vue === ONGLET_NAV[nom]) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('barre').classList.toggle('actif', nom === 'editeur');
    if (nom === 'accueil' || nom === 'devis') renderListes();
    if (nom === 'bilan') renderBilan();
    if (nom === 'tarifs') renderTarifs();
    if (nom === 'clients') renderClients();
    $('principal').scrollTop = 0;
    try { history.replaceState(null, '', '#' + nom); } catch (e) {}
  }

  function renderListes() {
    var rec = $('liste-recents'), all = $('liste-devis');
    rec.textContent = ''; all.textContent = '';
    var sorted = quotes.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    sorted.slice(0, 3).forEach(function (q) { rec.appendChild(ligneDevis(q, false)); });
    var mots = norm(listeRech.trim()).split(/\s+/).filter(Boolean);
    var vus = sorted.filter(function (q) {
      if (listeFiltre && statutDe(q) !== listeFiltre) return false;
      var hay = norm([q.affaire, q.lieu, q.commande, libModele(q), libStatut(q), F.fmtDate(q.date)].join(' '));
      return mots.every(function (m) { return hay.indexOf(m) >= 0; });
    });
    vus.forEach(function (q) { all.appendChild(ligneDevis(q, true)); });
    $('vide-recents').hidden = sorted.length > 0;
    $('vide-devis').hidden = sorted.length > 0;
    $('vide-devis').textContent = 'Aucun devis enregistré.';
    if (sorted.length && !vus.length) { $('vide-devis').hidden = false; $('vide-devis').textContent = 'Aucun devis ne correspond.'; }
    var fl = $('l-filtres'); fl.textContent = '';
    if (sorted.length) {
      [['', 'Tous']].concat(STATUTS).forEach(function (s) {
        var n = s[0] ? sorted.filter(function (q) { return statutDe(q) === s[0]; }).length : sorted.length;
        var b = el('button', 'chip' + (listeFiltre === s[0] ? ' on' : ''), s[1] + ' (' + n + ')');
        b.type = 'button'; b.dataset.f = s[0]; fl.appendChild(b);
      });
    }
    majRappel();
    majRecapAccueil();
    majRelances();
  }
  function majRecapAccueil() {
    var bloc = $('recap-accueil'); if (!bloc) return;
    bloc.hidden = false;
    var corps = $('recap-accueil-corps'), pied = $('recap-accueil-pied');
    corps.textContent = ''; pied.textContent = '';
    var tot = [0, 0], mois = [0, 0], mc = today().slice(0, 7);
    STATUTS.forEach(function (s) {
      var n = 0, m = 0;
      quotes.forEach(function (q) { if (statutDe(q) === s[0]) { n++; m += calc(q).total; } });
      tot[0] += n; tot[1] += m;
      var tr = el('tr', 'st-' + s[0]); tr.dataset.f = s[0]; tr.tabIndex = 0; tr.setAttribute('role', 'button');
      var th = el('th'); th.scope = 'row'; th.appendChild(el('span', 'badge st-' + s[0], s[1])); tr.appendChild(th);
      tr.appendChild(el('td', 'nb', String(n))); tr.appendChild(el('td', 'mt', euro(m)));
      corps.appendChild(tr);
    });
    quotes.forEach(function (q) { if (String(q.date || '').slice(0, 7) === mc) { mois[0]++; mois[1] += calc(q).total; } });
    var t1 = el('tr'); t1.appendChild(el('th', '', 'Total')); t1.appendChild(el('td', 'nb', String(tot[0]))); t1.appendChild(el('td', 'mt', euro(tot[1]))); pied.appendChild(t1);
    var t2 = el('tr', 'mois-c'); t2.appendChild(el('th', '', 'Ce mois-ci')); t2.appendChild(el('td', 'nb', String(mois[0]))); t2.appendChild(el('td', 'mt', euro(mois[1]))); pied.appendChild(t2);
  }
  function majRappel() {
    var r = $('rappel-sauv'); if (!r) return;
    var dernier = 0; try { dernier = Number(localStorage.getItem(KEY_EXPORT)) || 0; } catch (e) {}
    r.hidden = !(quotes.length && Date.now() - dernier > 7 * 864e5);
  }
  function dupliquer(q) {
    var c = JSON.parse(JSON.stringify(q));
    c.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    c.affaire = ''; c.commande = ''; c.date = today(); c.statut = 'brouillon';
    c.imgs = [null, null]; c.photos = []; delete c.photosPdf; delete c.envoyeLe; delete c.mail; delete c.sig; c.updated = Date.now(); c.num = prochainNum();
    ouvrir(c, 'infos'); saveNow();
  }
  /* Accueil : un appui sur un devis propose de changer son statut ou de l'ouvrir */
  var statCible = null;
  function ouvrirStatut(q) {
    statCible = q;
    $('stat-s').textContent = titre(q) + ' · ' + sousTitre(q) + ' · ' + euro(calc(q).total);
    var h = $('stat-opts'); h.textContent = '';
    STATUTS.forEach(function (s) {
      var b = el('button', 'btn' + (statutDe(q) === s[0] ? '' : ' sec'), s[1] + (statutDe(q) === s[0] ? ' ✓' : ''));
      b.type = 'button'; b.dataset.st = s[0]; h.appendChild(b);
    });
    $('stat').hidden = false;
  }
  function ligneDevis(q, avecSup) {
    var li = el('li', 'devis-li');
    var b = el('button', 'devis-ouvrir');
    b.type = 'button';
    var s = calc(q);
    b.appendChild(el('span', 't', titre(q)));
    var st = statutDe(q);
    var sl = el('span', 's', sousTitre(q) + ' · ' + s.lines + (s.lines > 1 ? ' lignes' : ' ligne') + ' ');
    sl.appendChild(el('span', 'badge st-' + st, libStatut(q)));
    b.appendChild(sl);
    b.appendChild(el('span', 'm', euro(s.total)));
    b.addEventListener('click', function () { if (avecSup) ouvrir(q); else ouvrirStatut(q); });
    li.appendChild(b);
    if (avecSup) {
      var dp = el('button', 'devis-sup', 'Dupliquer');
      dp.type = 'button';
      dp.addEventListener('click', function () { dupliquer(q); });
      var ac = el('div', 'devis-acts');
      ac.appendChild(dp);
      var d = el('button', 'devis-sup', 'Supprimer');
      d.type = 'button';
      var t = null;
      d.addEventListener('click', function () {
        if (!d.classList.contains('conf')) {
          d.classList.add('conf'); d.textContent = 'Confirmer';
          t = setTimeout(function () { d.classList.remove('conf'); d.textContent = 'Supprimer'; }, 4000);
          return;
        }
        clearTimeout(t);
        quotes = quotes.filter(function (x) { return x !== q; });
        if (cur === q) cur = null;
        try { localStorage.setItem(KEY, JSON.stringify(quotes)); } catch (e) {}
        renderListes();
      });
      ac.appendChild(d);
      li.appendChild(ac);
    }
    return li;
  }

  function setModel(m) {
    model = m;
    CAT = m === 'enedis' ? CAT_E : m === 'prive' ? CAT_P : CAT_G;
    document.body.dataset.model = m;
    $('lbl-lieu').textContent = m === 'enedis' || m === 'prive' ? 'Commune' : 'Lieu';
    $('lbl-affaire').textContent = m === 'prive' ? 'Dossier' : 'Affaire n°';
    $('lbl-chargecl').textContent = m === 'prive' ? 'Affaire suivie par (chez le client)' : "Chargé d'affaires GRDF";
    $('slot-t0').textContent = m === 'enedis' || m === 'prive' ? 'Vue du projet de forage' : 'Vue forage (plan)';
    $('slot-t1').textContent = m === 'enedis' ? 'Image 2 (facultative)' : 'Profil en long';
    if (built !== m) { buildPostes(); built = m; }
  }

  function ouvrir(q, onglet) {
    cur = q;
    setModel(modeleDe(q));
    if (model === 'enedis' && !q.e) q.e = JSON.parse(JSON.stringify(E_DEFAUT));
    try { localStorage.setItem(KEY_CUR, q.id); } catch (e) {}
    majHintZone();
    $('f-commande').value = q.commande || '';
    $('f-affaire').value = q.affaire || '';
    if (model === 'grdf' && q.chargeCl === undefined) { q.chargeCl = q.charge || ''; q.charge = dansListe(q.charge); }
    /* Le champ du client ne reprend jamais un des chargés For-Drill (Yoann, Yannick, Thibault) */
    if (model === 'grdf' && dansListe(q.chargeCl)) q.chargeCl = '';
    $('f-charge').value = q.charge || '';
    $('f-chargeCl').value = q.chargeCl || '';
    $('f-client').value = q.clientId && clients.some(function (c) { return c.id === q.clientId; }) ? q.clientId : (q.clientNom ? '__libre' : '');
    $('f-clientLibre').hidden = $('f-client').value !== '__libre';
    $('f-clientLibre').value = q.clientNom || '';
    majClientInfo();
    $('f-lieu').value = q.lieu || '';
    $('f-intitule').value = q.intitule || '';
    $('f-clAdr').value = q.clAdr || '';
    $('f-date').value = q.date || today();
    $('f-statut').value = statutDe(q);
    if (!q.num) { q.num = prochainNum(); saveSoon(); }
    $('f-num').value = q.num;
    $('f-notes').value = q.notes || '';
    renderSig();
    if (model === 'enedis') {
      /* Devis faits avant la séparation des deux champs : le nom sous le n° d'affaire était celui du choix unique */
      if (q.e.chargeCl === undefined) q.e.chargeCl = q.e.charge || '';
      if (dansListe(q.e.chargeCl)) q.e.chargeCl = '';
      document.querySelectorAll('[data-e]').forEach(function (f) {
        var v = q.e[f.dataset.e];
        if (v == null) v = E_DEFAUT[f.dataset.e];
        f.value = NUM_E[f.dataset.e] ? decStr(v) : v;
      });
    }
    $('recherche').value = '';
    afficherRecherche();
    syncTout();
    chapitres.forEach(function (c) { ouvrirChap(c, c.codes.some(function (k) { return q.qty[k] > 0; })); });
    renderPlans();
    montrer('editeur');
    setTab(onglet || (Object.keys(q.qty).length ? 'postes' : 'infos'));
    majTitre();
  }
  function majTitre() {
    $('ed-titre').textContent = cur && (cur.affaire || cur.lieu) ? titre(cur) : 'Devis ' + libModele(cur);
  }

  function setTab(t) {
    tab = t;
    document.querySelectorAll('.onglets button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    ['infos', 'postes', 'plans', 'recap'].forEach(function (n) { $('p-' + n).classList.toggle('actif', n === t); });
    if (t === 'recap') { renderRecap(); renderMail(); mailMsg(''); pdfMsg(''); }
    $('barre-btn').hidden = t === 'recap';
    $('principal').scrollTop = 0;
  }

  /* ---------- Postes ---------- */
  /* Entreprises privées : prix modifiable ligne par ligne, dans le devis (cur.prix[code]) */
  function prixDe(q, r) { return q && q.prix && q.prix[r.code] != null ? q.prix[r.code] : r.p; }
  function setPrix(code, v) {
    var r = byCode[code]; if (!cur || !r) return;
    if (v == null || v === r.p) { if (cur.prix) { delete cur.prix[code]; if (!Object.keys(cur.prix).length) delete cur.prix; } }
    else { cur.prix = cur.prix || {}; cur.prix[code] = v; }
    saveSoon();
  }
  function metaText(r, q) {
    if (r.pts !== undefined) {
      var s = r.code + ' · ' + r.u + ' · ' + (r.adm ? 'ADM' : n2(r.pts) + ' pts');
      if (q && !r.adm) s += ' · ligne ' + n2(r.pts * q) + ' pts';
      return s;
    }
    if (r.p == null) return (r.num || r.code) + ' · ' + r.u + ' · ' + (r.pn || 'pas chiffré');
    if (model === 'prive' && cur) { var pv = prixDe(cur, r); return (r.num || r.code) + ' · ' + r.u + (pv ? ' · ' + euro(pv) + (cur.prix && cur.prix[r.code] != null ? ' (modifié)' : '') + (q ? ' · ligne ' + euro(q * pv) : '') : ' · saisis le prix ci-dessous'); }
    if (r.pz && !r.p) return (r.num || r.code) + ' · ' + r.u + ' · prix à saisir dans Tarifs';
    return (r.num || r.code) + ' · ' + r.u + ' · ' + euro(r.p) + (q ? ' · ligne ' + euro(q * r.p) : '');
  }
  function ligne(r) {
    var d = el('div', 'ligne');
    d.dataset.code = r.code;
    var fv = el('button', 'fav' + (favs[r.code] ? ' on' : ''), favs[r.code] ? '★' : '☆');
    fv.type = 'button'; fv.setAttribute('aria-label', 'Favori'); fv.setAttribute('aria-pressed', favs[r.code] ? 'true' : 'false');
    d.appendChild(fv);
    var info = el('div', 'info');
    info.appendChild(el('div', 'lib', r.t));
    info.appendChild(el('div', 'meta', metaText(r, 0)));
    if (model === 'prive' && r.p != null) {
      var pu = el('label', 'pu', 'Prix unitaire HT (€) ');
      var pi = el('input', 'pu-in'); pi.type = 'text'; pi.inputMode = 'decimal'; pi.autocomplete = 'off'; pi.setAttribute('aria-label', 'Prix unitaire en euros, ' + r.t);
      pu.appendChild(pi); info.appendChild(pu);
    }
    d.appendChild(info);
    if (r.p == null && r.pts === undefined) {
      d.appendChild(el('span', 'nc', 'Non chiffré'));
      return d;
    }
    var q = el('div', 'qte');
    var m = el('button', 'pm', '−'); m.type = 'button'; m.dataset.d = '-1'; m.setAttribute('aria-label', 'Retirer 1');
    var inp = el('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.placeholder = '0'; inp.setAttribute('aria-label', 'Quantité, ' + r.t); inp.autocomplete = 'off';
    var p = el('button', 'pm', '+'); p.type = 'button'; p.dataset.d = '1'; p.setAttribute('aria-label', 'Ajouter 1');
    q.appendChild(m); q.appendChild(inp); q.appendChild(p);
    d.appendChild(q);
    return d;
  }

  function buildPostes() {
    var host = $('chapitres');
    host.textContent = '';
    chapitres = []; byCode = {};
    var chap = null, sub = '', subT = '', zone = '', bordT = '';
    CAT.forEach(function (r) {
      if (r.k === 'bord') {
        bordT = r.t;
        host.appendChild(el('div', 'bord', r.t));
      } else if (r.k === 'chap') {
        var sec = el('section', 'chap');
        var b = el('button', 'chap-t'); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
        var tt = el('span', 'tt', r.t);
        var nb = el('span', 'nb'); nb.hidden = true;
        b.appendChild(tt); b.appendChild(nb); b.appendChild(el('span', 'fl'));
        var body = el('div', 'chap-b'); body.hidden = true;
        sec.appendChild(b); sec.appendChild(body);
        host.appendChild(sec);
        chap = { btn: b, body: body, nb: nb, codes: [], titre: r.t, n: r.n };
        chapitres.push(chap);
        sub = ''; subT = ''; zone = '';
        b.addEventListener('click', function (c) { return function () { ouvrirChap(c, c.body.hidden); }; }(chap));
      } else if (r.k === 'note') {
        chap.body.appendChild(el('p', 'note', r.t));
      } else if (r.k === 'sub') {
        sub = r.n; subT = r.t; zone = '';
        chap.body.appendChild(el('div', 'sub', (r.n ? r.n + '  ' : '') + r.t));
      } else if (r.k === 'zone') {
        zone = r.t;
        chap.body.appendChild(el('div', 'zone', r.t));
      } else if (r.k === 'item') {
        if (model === 'enedis') {
          r.ctx = [chap.titre, subT, zone].filter(Boolean).join(' · ');
        } else {
          var mc = /^CHAPITRE\s*(\d+)\s*:\s*(.*)$/i.exec(chap.titre);
          var chLib = mc ? 'Ch. ' + mc[1] : chap.n.replace('Chap.', 'Ch. ');
          r.ctx = sub ? [chLib, sub + ' ' + subT, zone].filter(Boolean).join(' · ') : chLib + ' · ' + (mc ? mc[2] : chap.titre);
        }
        r.sx = norm([bordT, chap.titre, sub, subT, zone, r.t, r.code, r.num, r.u].join(' '));
        byCode[r.code] = r;
        chap.codes.push(r.code);
        r.chap = chap;
        chap.body.appendChild(ligne(r));
      }
    });
  }
  function ouvrirChap(c, ouvert) {
    c.body.hidden = !ouvert;
    c.btn.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
  }

  function qtyOf(code) { return cur && cur.qty[code] > 0 ? cur.qty[code] : 0; }
  function parseQty(s) {
    var n = Number(String(s).replace(/\s/g, '').replace(',', '.'));
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n * 1000) / 1000;
  }
  function setQty(code, v, source) {
    if (!cur || !byCode[code]) return;
    if (v > 0) cur.qty[code] = v; else delete cur.qty[code];
    syncCode(code, source);
    majChap(byCode[code].chap);
    majBarre();
    saveSoon();
  }
  function syncCode(code, source) {
    var q = qtyOf(code), r = byCode[code];
    if (!r) return;
    document.querySelectorAll('.ligne[data-code="' + code + '"]').forEach(function (row) {
      var inp = row.querySelector('.qte input') || row.querySelector('input');
      if (inp && inp !== source) inp.value = q ? F.fmtQty(q).replace(/\s/g, '') : '';
      var pin = row.querySelector('.pu-in');
      if (pin && pin !== source) pin.value = decStr(prixDe(cur, r));
      if (pin) row.classList.toggle('pu-mod', !!(cur && cur.prix && cur.prix[code] != null));
      row.classList.toggle('sel', q > 0);
      var meta = row.querySelector('.meta');
      if (meta && (r.p != null || r.pts !== undefined)) meta.textContent = metaText(r, q);
    });
  }
  function majChap(c) {
    var n = c.codes.filter(function (k) { return qtyOf(k) > 0; }).length;
    c.nb.hidden = !n; c.nb.textContent = n;
  }
  function syncTout() {
    Object.keys(byCode).forEach(function (k) { syncCode(k, null); });
    chapitres.forEach(majChap);
    majBarre();
  }
  function majBarre() {
    if (!cur) return;
    var t = calc(cur);
    $('barre-total').textContent = euro(t.total);
    $('barre-n').textContent = t.lines + (t.lines > 1 ? ' lignes chiffrées' : ' ligne chiffrée');
    if (tab === 'recap') renderRecap();
  }

  function onPostes(e) {
    var row = e.target.closest('.ligne');
    if (!row) return;
    var code = row.dataset.code;
    if (e.type === 'click') {
      if (e.target.closest('.fav')) { basculerFav(code); return; }
      var pm = e.target.closest('.pm');
      if (!pm) return;
      var v = Math.max(0, Math.round((qtyOf(code) + Number(pm.dataset.d)) * 1000) / 1000);
      setQty(code, v, null);
    } else if (e.type === 'input') {
      if (e.target.classList.contains('pu-in')) {
        var s = String(e.target.value).replace(/\s/g, '').replace(',', '.'), pv = s === '' ? null : Number(s);
        if (pv != null && (!isFinite(pv) || pv < 0)) return;
        setPrix(code, pv != null ? Math.round(pv * 100) / 100 : null);
        syncCode(code, e.target); majBarre();
        return;
      }
      setQty(code, parseQty(e.target.value), e.target);
    } else if (e.type === 'focusout') {
      syncCode(code, null);
    }
  }

  function basculerFav(code) {
    if (favs[code]) delete favs[code]; else favs[code] = 1;
    sauverFavs();
    document.querySelectorAll('.ligne[data-code="' + code + '"] .fav').forEach(function (b) {
      b.classList.toggle('on', !!favs[code]); b.textContent = favs[code] ? '★' : '☆'; b.setAttribute('aria-pressed', favs[code] ? 'true' : 'false');
    });
    if (favMode) afficherRecherche();
  }
  function afficherRecherche() {
    var q = norm($('recherche').value.trim());
    var res = $('resultats');
    res.textContent = '';
    $('btn-favs').classList.toggle('on', favMode); $('btn-favs').setAttribute('aria-pressed', favMode ? 'true' : 'false');
    if (!q && !favMode) { res.hidden = true; $('chapitres').hidden = false; return; }
    var mots = q.split(/\s+/);
    var trouves = CAT.filter(function (r) {
      if (r.k !== 'item') return false;
      if (favMode && !q) return !!favs[r.code];
      return mots.every(function (m) {
        var e = m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp('(^|[^a-z0-9])' + e + (m.length <= 2 ? '([^a-z0-9]|$)' : '')).test(r.sx);
      });
    });
    $('chapitres').hidden = true; res.hidden = false;
    var info = el('p', 'res-info', favMode && !q ? (trouves.length ? trouves.length + ' favori' + (trouves.length > 1 ? 's' : '') + '. Appuie sur ★ pour en retirer.' : 'Aucun favori. Appuie sur ☆ à côté d\'un poste pour l\'ajouter ici.') : trouves.length + (trouves.length > 1 ? ' postes trouvés' : ' poste trouvé') + (trouves.length > 60 ? ', les 60 premiers sont affichés' : ''));
    res.appendChild(info);
    var box = el('div', 'res');
    trouves.slice(0, 60).forEach(function (r) {
      var l = ligne(r);
      l.querySelector('.info').appendChild(el('div', 'ctx', r.ctx));
      box.appendChild(l);
    });
    res.appendChild(box);
    trouves.slice(0, 60).forEach(function (r) { syncCode(r.code, null); });
  }

  /* ---------- Plans ---------- */
  function renderPlans() {
    [0, 1].forEach(function (i) {
      var slot = $('slot-' + i), img = slot.querySelector('img'), sup = slot.querySelector('[data-sup-img]');
      var im = cur && cur.imgs && cur.imgs[i];
      if (im) { img.src = im.data; img.hidden = false; img.alt = 'Image ' + (i + 1); sup.hidden = false; }
      else { img.removeAttribute('src'); img.hidden = true; sup.hidden = true; }
      slot.querySelector('label').textContent = im ? "Remplacer l'image" : 'Ajouter une image';
      var dd = slot.querySelector('[data-dessin]'); if (dd) dd.hidden = !im;
    });
    renderPhotos();
    majCarte();
  }
  var carteGps = null;
  function majCarte() {
    var a = $('carte-lien'); if (!a) return;
    var l = cur && cur.lieu ? cur.lieu.trim() : '';
    if (carteGps) a.href = 'https://earth.google.com/web/@' + carteGps[0].toFixed(6) + ',' + carteGps[1].toFixed(6) + ',0a,400d,35y,0h,0t,0r';
    else if (l) a.href = 'https://earth.google.com/web/search/' + encodeURIComponent(l);
    else a.href = 'https://earth.google.com/web/';
  }
  function carteMsg(t) { var m = $('carte-msg'); m.textContent = t; m.hidden = !t; }
  function positionGps() {
    if (!navigator.geolocation) { carteMsg('Position indisponible ici. Ouvre Google Earth et cherche le chantier.'); return; }
    carteMsg('Recherche de la position…');
    navigator.geolocation.getCurrentPosition(function (p) {
      carteGps = [p.coords.latitude, p.coords.longitude]; majCarte();
      carteMsg('Position trouvée. Appuie sur « Ouvrir Google Earth ».');
    }, function () { carteMsg('Position refusée ou indisponible. Ouvre Google Earth et cherche le chantier.'); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }
  function dessiner(i) {
    var im = cur && cur.imgs && cur.imgs[i];
    if (!im || !window.FD_DRAW) return;
    var id = cur.id;
    window.FD_DRAW.ouvrir(im, function (res) {
      if (!cur || cur.id !== id) return;
      cur.imgs[i] = res; renderPlans(); saveNow();
    });
  }
  function lireImage(file, slot) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var s = Math.min(1, 1600 / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      if (!cur.imgs) cur.imgs = [null, null];
      cur.imgs[slot] = { data: c.toDataURL('image/jpeg', 0.8), w: c.width, h: c.height };
      renderPlans(); saveNow();
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  }

  /* ---------- Récap et PDF ---------- */
  function renderRecap() {
    var host = $('recap-lignes');
    host.textContent = '';
    var t = calc(cur);
    $('recap-total').textContent = euro(t.total);
    var n = 0;
    CAT.forEach(function (r) {
      if (r.k !== 'item') return;
      var q = qtyOf(r.code);
      if (!q) return;
      n++;
      var l = el('div', 'recap-l');
      var g = el('div', 'g');
      g.appendChild(el('div', '', r.t));
      var dtl, mnt;
      if (r.pts !== undefined) {
        dtl = (r.par ? r.par + ' · ' : '') + r.code + ' · ' + F.fmtQty(q) + ' ' + r.u + (r.adm ? ' · ADM' : ' × ' + n2(r.pts) + ' pts');
        mnt = r.adm ? '' : n2(r.pts * q) + ' pts';
      } else {
        var pr = model === 'prive' ? prixDe(cur, r) : r.p;
        dtl = (r.num || r.code) + ' · ' + F.fmtQty(q) + ' ' + r.u + (pr == null ? ' · non chiffré' : ' × ' + F.fmt(pr));
        mnt = pr == null ? '' : euro(q * pr);
      }
      g.appendChild(el('div', 'd', dtl));
      l.appendChild(g);
      l.appendChild(el('div', 'm', mnt));
      host.appendChild(l);
    });
    if (model === 'prive' && n) {
      var SP = FP.calculer(cur, CAT_P), bx = el('div', 'recap-s');
      [['Total HT', SP.ht], ['TVA 20 %', SP.tva], ['Total TTC', SP.ttc]].forEach(function (p) {
        var l = el('div', 'l'); l.appendChild(el('span', '', p[0])); l.appendChild(el('b', '', euro(p[1]))); bx.appendChild(l);
      });
      host.appendChild(bx);
    }
    if (model === 'enedis' && n) {
      var T = FE.totals(cur, ENE);
      var box = el('div', 'recap-s');
      [['Forage', T.forage], ['Détection', T.detection]].forEach(function (p) {
        if (!p[1].lines) return;
        var l = el('div', 'l');
        l.appendChild(el('span', '', p[0] + ' : ' + n2(p[1].points) + ' pts × ' + Number(p[1].prix).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })));
        l.appendChild(el('b', '', euro(p[1].euros)));
        box.appendChild(l);
      });
      host.appendChild(box);
    }
    $('recap-vide').hidden = n > 0;
    $('btn-pdf').disabled = n === 0;
  }
  function pdfMsg(t, err) {
    var m = $('pdf-msg');
    m.textContent = t; m.hidden = !t; m.classList.toggle('err', !!err);
  }
  function nomFichier() {
    var base = (cur.affaire || cur.lieu || cur.date || 'devis').replace(/[^A-Za-z0-9À-ÿ \-_.]/g, ' ').replace(/\s+/g, ' ').trim();
    return (((model === 'enedis' ? 'Devis ENEDIS - ' + regionDe(cur) + ' ' : model === 'prive' ? 'Devis ' : 'Devis GRDF - AURA ') + base).slice(0, 64) + (cur.num ? ' ' + cur.num : '')) + '.pdf';
  }
  function construirePdf() {
    var J = window.jspdf && window.jspdf.jsPDF;
    if (!J || !F) { pdfMsg("La bibliothèque PDF ne s'est pas chargée. Vérifie la connexion et recharge la page.", true); return null; }
    var blob;
    try {
      var doc = model === 'enedis'
        ? FE.build(J, cur, ENE, Object.assign({}, window.PDF_ASSETS, window.PDF_ASSETS_ENEDIS))
        : model === 'prive' ? FP.build(J, cur, CAT_P, window.PDF_ASSETS)
        : F.buildPdf(J, cur, CAT_G, window.PDF_ASSETS);
      blob = doc.output('blob');
    } catch (e) {
      pdfMsg("Le PDF n'a pas pu être créé. Vérifie les quantités et réessaie.", true); return null;
    }
    return blob;
  }
  function partagerPdf() {
    pdfMsg('');
    if (!cur) return;
    var blob = construirePdf(); if (!blob) return;
    var f;
    try { f = new File([blob], nomFichier(), { type: 'application/pdf' }); } catch (e) { f = null; }
    if (!f || !navigator.share || !navigator.canShare || !navigator.canShare({ files: [f] })) {
      pdfMsg("Le partage direct n'est pas disponible dans cette vue. Utilise « Télécharger le PDF », puis joins-le à ton mail.", true); return;
    }
    navigator.share({ files: [f], title: nomFichier().replace(/\.pdf$/, ''), text: mailObjetDefaut() }).then(function () {
      pdfMsg('PDF partagé.');
    }, function (e) {
      if (e && e.name === 'AbortError') pdfMsg('Partage annulé.');
      else pdfMsg("Le partage n'a pas marché ici. Utilise « Télécharger le PDF », puis joins-le à ton mail.", true);
    });
  }
  function genererPdf() {
    pdfMsg('');
    var blob = construirePdf(); if (!blob) return;
    if (!dl) { pdfMsg("Le téléchargement n'est pas disponible dans cette vue. Ouvre l'appli depuis Claude, connecté à ton compte.", true); return; }
    dl.save({ filename: nomFichier(), data: blob }).then(function () {
      pdfMsg('PDF enregistré.');
    }, function (e) {
      var c = e && e.code;
      if (c === 'declined') pdfMsg('Téléchargement annulé.');
      else if (c === 'host_unavailable') pdfMsg("Ce téléphone ne sait pas enregistrer de fichier depuis l'appli. Ouvre-la dans un navigateur.", true);
      else pdfMsg("Impossible d'enregistrer le PDF.", true);
    });
  }

  /* ---------- Signatures ---------- */
  function renderSig() {
    var s = (cur && cur.sig) || {};
    ['client', 'ent'].forEach(function (k) {
      var w = s[k], img = $('sig-' + k + '-img'), t = $('sig-' + k + '-txt');
      if (w && w.data) {
        img.src = w.data; img.hidden = false;
        t.textContent = 'Signé' + (w.nom ? ' par ' + w.nom : '') + (w.date ? ' le ' + F.fmtDate(w.date) : '');
      } else { img.removeAttribute('src'); img.hidden = true; t.textContent = 'Pas encore signé'; }
      document.querySelector('[data-sig="' + k + '"]').textContent = w && w.data ? 'Refaire' : 'Signer';
      document.querySelector('[data-sig-eff="' + k + '"]').hidden = !(w && w.data);
    });
  }
  function signer(k) {
    if (!cur || !window.FD_SIGN) return;
    var id = cur.id, w = cur.sig && cur.sig[k];
    window.FD_SIGN.ouvrir({ titre: k === 'client' ? 'Signature du client' : 'Signature For-Drill', nom: (w && w.nom) || (k === 'ent' ? 'Yoann VIDONI' : '') }, function (res) {
      if (!res || !cur || cur.id !== id) return;
      cur.sig = cur.sig || {};
      cur.sig[k] = { data: res.data, w: res.w, h: res.h, nom: res.nom, date: today() };
      renderSig(); saveNow();
    });
  }

  /* ---------- Saisie à la voix ---------- */
  var dict = null, dictChamp = null;
  function initDictee(d) {
    if (!d) return;
    dict = d;
    document.querySelectorAll('[data-mic]').forEach(function (b) { b.hidden = false; });
    d.onFinal(function (e) {
      if (!dictChamp || !e.text) return;
      var f = dictChamp, v = f.value;
      f.value = v ? v + e.text : e.text.replace(/^\s+/, '');
      f.dispatchEvent(new Event('input', { bubbles: true }));
    });
    d.onState(function (e) {
      var on = e.state === 'listening' || e.state === 'starting';
      document.querySelectorAll('[data-mic]').forEach(function (b) { b.classList.toggle('on', !!(on && dictChamp && b.dataset.mic === dictChamp.id)); });
      if (!on && e.state === 'idle') dictChamp = null;
    });
  }
  function dicter(b) {
    if (!dict) return;
    var f = $(b.dataset.mic);
    if (dict.active() && dictChamp === f) { dict.stop(); return; }
    dictChamp = f;
    dict.start().catch(function () { dictChamp = null; });
  }

  /* ---------- Destinataires mémorisés ---------- */
  var dests = [], KEY_DEST = 'fd-dest-v1';
  function emailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function chargerDests() {
    try { var l = JSON.parse(localStorage.getItem(KEY_DEST) || '[]'); dests = Array.isArray(l) ? l.filter(function (x) { return typeof x === 'string' && emailOk(x); }).slice(0, 30) : []; } catch (e) { dests = []; }
  }
  function sauverDests() { try { localStorage.setItem(KEY_DEST, JSON.stringify(dests)); } catch (e) {} }
  function renderDest() {
    var h = $('m-dest'); h.textContent = '';
    dests.forEach(function (d) {
      var c = el('div', 'chip'); c.style.cursor = 'pointer';
      var t = el('span', '', d); t.dataset.d = d; t.setAttribute('role', 'button');
      var x = el('span', 'x', '✕'); x.dataset.dx = d; x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Oublier ' + d);
      c.appendChild(t); c.appendChild(x); h.appendChild(c);
    });
  }
  function majMem() {
    var v = $('m-to').value.trim();
    $('m-mem').hidden = !(emailOk(v) && dests.indexOf(v) < 0);
  }

  /* ---------- Bilan ---------- */
  function renderBilan() {
    var host = $('bilan-corps'); host.textContent = '';
    $('bilan-vide').hidden = quotes.length > 0;
    if (!quotes.length) return;
    var par = { brouillon: [0, 0], envoye: [0, 0], accepte: [0, 0], refuse: [0, 0] }, mois = {};
    quotes.forEach(function (q) {
      var t = calc(q).total, s = statutDe(q);
      par[s][0]++; par[s][1] += t;
      var m = String(q.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(m)) {
        mois[m] = mois[m] || { acc: 0, oth: 0 };
        if (s === 'accepte') mois[m].acc += t; else if (s !== 'refuse') mois[m].oth += t;
      }
    });
    var grille = el('div', 'bilan-grille');
    function carte(k, v, n) {
      var c = el('div', 'bilan-carte'); c.appendChild(el('span', 'k', k)); c.appendChild(el('span', 'v', v));
      if (n) c.appendChild(el('span', 'n', n));
      grille.appendChild(c);
    }
    function nb(n) { return n + ' devis'; }
    carte('Acceptés', euro(par.accepte[1]), nb(par.accepte[0]));
    carte('En attente (envoyés)', euro(par.envoye[1]), nb(par.envoye[0]));
    carte('Brouillons', euro(par.brouillon[1]), nb(par.brouillon[0]));
    carte('Refusés', euro(par.refuse[1]), nb(par.refuse[0]));
    var dec = par.accepte[0] + par.refuse[0];
    carte("Taux d'acceptation", dec ? Math.round(par.accepte[0] / dec * 100) + ' %' : '–', dec ? par.accepte[0] + (par.accepte[0] > 1 ? ' acceptés' : ' accepté') + ' sur ' + dec + (dec > 1 ? ' décidés' : ' décidé') : 'Aucun devis décidé');
    carte('Panier moyen accepté', par.accepte[0] ? euro(par.accepte[1] / par.accepte[0]) : '–', par.accepte[0] ? 'par devis accepté' : '');
    host.appendChild(grille);
    var bloc = el('div', 'bloc'); bloc.style.marginTop = '14px';
    bloc.appendChild(el('h2', '', 'Par mois'));
    var cles = Object.keys(mois).sort().reverse().slice(0, 12);
    var max = 0; cles.forEach(function (k) { max = Math.max(max, mois[k].acc + mois[k].oth); });
    if (!max) bloc.appendChild(el('p', 'vide', 'Aucun montant à afficher pour le moment.'));
    var NOMS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    if (max) cles.forEach(function (k) {
      var r = el('div', 'mois'), v = mois[k];
      r.appendChild(el('span', '', NOMS[Number(k.slice(5)) - 1] + ' ' + k.slice(2, 4)));
      var b = el('div', 'barre-m');
      var a = el('i', 'acc'); a.style.width = (v.acc / max * 100) + '%';
      var o = el('i', 'oth'); o.style.width = (v.oth / max * 100) + '%';
      b.appendChild(a); b.appendChild(o); r.appendChild(b);
      r.appendChild(el('span', 'eur', euro(v.acc + v.oth)));
      bloc.appendChild(r);
    });
    if (max) {
      var lg = el('div', 'legende'); lg.appendChild(el('span', 'a', 'Acceptés')); lg.appendChild(el('span', 'o', 'Brouillons et envoyés')); bloc.appendChild(lg);
      var note = el('p', 'vide', 'Les devis refusés ne sont pas comptés. Le mois est celui de la date du devis.'); note.style.fontSize = '.8rem'; bloc.appendChild(note);
    }
    host.appendChild(bloc);
  }

  /* ---------- Export Excel ---------- */
  function exporterXlsx() {
    pdfMsg('');
    if (!cur) return;
    if (!window.XLSX) { pdfMsg("La bibliothèque Excel ne s'est pas chargée. Recharge la page.", true); return; }
    if (!dl) { pdfMsg("L'enregistrement de fichier n'est pas disponible dans cette vue.", true); return; }
    var X = window.XLSX, wb = X.utils.book_new();
    function feuille(nom, aoa, cols) {
      var ws = X.utils.aoa_to_sheet(aoa);
      ws['!cols'] = cols.map(function (w) { return { wch: w }; });
      X.utils.book_append_sheet(wb, ws, nom);
    }
    function num(v, f) { var c = { t: 'n', v: v }; if (f) c.f = f; return c; }
    if (model === 'enedis') {
      var T = FE.totals(cur, ENE);
      [['forage', 'Forage', T.forage], ['detection', 'Détection', T.detection]].forEach(function (s) {
        var key = s[0], st = s[2];
        if (!st.lines) return;
        var aoa = [['ESTIMATION ENEDIS - ' + regionDe(cur) + ' - ' + s[1]], [], ['N° Marché', ENE.forage.marche], ['Commune', cur.lieu || ''], ['N° Affaire', cur.affaire || ''], ["Chargé d'affaires", (cur.e && (cur.e.chargeCl != null ? cur.e.chargeCl : cur.e.charge)) || ''], ['Série', ENE[key].serie], ['Date', F.fmtDate(cur.date)], ['N° Devis', cur.num || ''], []];
        aoa.push(['Chapitre', 'N° Service', 'Désignation', 'Unité', 'Nombre de points', 'Quantité', 'Total points']);
        var first = aoa.length + 1, feu = '', chap = '';
        CAT_E.forEach(function (r) {
          if (r.k === 'bord') { feu = r.t.indexOf('Forage') === 0 ? 'forage' : 'detection'; return; }
          if (feu !== key) return;
          if (r.k === 'chap') { chap = r.t; return; }
          if (r.k !== 'item') return;
          var q = qtyOf(r.code); if (!q) return;
          var row = aoa.length + 1;
          aoa.push([chap, String(r.code), r.t, r.u, r.adm ? 'ADM' : num(r.pts), num(q), r.adm ? '' : num(r.pts * q, 'E' + row + '*F' + row)]);
        });
        var last = aoa.length;
        aoa.push([]);
        var brut = Object.keys(st.groups).reduce(function (a, g) { return a + st.groups[g].raw; }, 0);
        aoa.push(['', '', '', '', '', 'Total points bruts', num(brut, 'SUM(G' + first + ':G' + last + ')')]);
        aoa.push(['', '', '', '', '', 'Total points après revalorisation', num(st.points)]);
        aoa.push(['', '', '', '', '', 'Prix du point (€)', num(st.prix)]);
        var rp = aoa.length;
        aoa.push(['', '', '', '', '', 'Total (€)', num(st.euros, 'G' + (rp - 1) + '*G' + rp)]);
        feuille(s[1], aoa, [26, 12, 62, 8, 16, 10, 14]);
      });
      if (wb.SheetNames.length === 0) { pdfMsg('Aucune ligne chiffrée à exporter.', true); return; }
    } else if (model === 'prive') {
      var SP2 = FP.calculer(cur, CAT_P);
      if (!SP2.lines) { pdfMsg('Aucune ligne chiffrée à exporter.', true); return; }
      var a3 = [['DEVIS UNITAIRE ESTIMATIF - ENTREPRISES PRIVÉES'], [], ['Devis n°', cur.num || ''], ['Date', F.fmtDate(cur.date)], ['Client', cur.clAdr || ''], ['Affaire suivie par', cur.chargeCl || ''], ['Dossier', cur.affaire || ''], ['Commune', cur.lieu || ''], ['Intitulé', cur.intitule || ''], ["Offre valable jusqu'au", FP.plusJours(cur.date, 60)], []];
      a3.push(['N°', 'Intitulé', 'Unité', 'Quantité', 'Coût unitaire (€)', 'Montant HT (€)']);
      var f3 = a3.length + 1;
      SP2.chaps.forEach(function (c) {
        a3.push([c.t, '', '', '', '', '']);
        c.rows.forEach(function (x) { var rw = a3.length + 1; a3.push([String(x.r.num || x.r.code), x.r.t, x.r.u, num(x.q), num(x.pu), num(Math.round(x.q * x.pu * 100) / 100, 'D' + rw + '*E' + rw)]); });
      });
      var l3 = a3.length;
      a3.push([]);
      var rt = a3.length + 1;
      a3.push(['', '', '', '', 'TOTAL H.T', num(SP2.ht, 'SUM(F' + f3 + ':F' + l3 + ')')]);
      a3.push(['', '', '', '', 'TVA 20 %', num(SP2.tva, 'F' + rt + '*20/100')]);
      a3.push(['', '', '', '', 'TOTAL T.T.C', num(SP2.ttc, 'F' + rt + '+F' + (rt + 1))]);
      feuille('Devis', a3, [10, 70, 9, 10, 18, 16]);
    } else {
      var a2 = [['ESTIMATION FORAGE DIRIGÉ - GRDF AURA'], [], ['Titulaire', 'FOR-DRILL N°60027680'], ['Marché', 'D40BTGACG0 - SE AURA & PACA forage dirigé complexe'], ['Commande', cur.commande || ''], ['Affaire n°', cur.affaire || ''], ["Chargé d'affaires", (cur.chargeCl != null ? cur.chargeCl : cur.charge) || ''], ['Lieu', cur.lieu || ''], ['Date', F.fmtDate(cur.date)], ['Devis n°', cur.num || ''], []];
      a2.push(['Chapitre', 'N° FS', 'Désignation', 'Unité', 'Prix remis (€)', 'Quantité', 'Total (€)']);
      var first2 = a2.length + 1, chap2 = '';
      CAT_G.forEach(function (r) {
        if (r.k === 'chap') { chap2 = r.t; return; }
        if (r.k !== 'item') return;
        var q = qtyOf(r.code); if (!q) return;
        var row = a2.length + 1;
        a2.push([chap2, String(r.code), r.t, r.u, r.p == null ? 'pas chiffré' : num(r.p), num(q), r.p == null ? '' : num(q * r.p, 'E' + row + '*F' + row)]);
      });
      if (a2.length < first2) { pdfMsg('Aucune ligne chiffrée à exporter.', true); return; }
      var last2 = a2.length;
      a2.push([]);
      a2.push(['', '', '', '', '', 'TOTAL (€)', num(calc(cur).total, 'SUM(G' + first2 + ':G' + last2 + ')')]);
      feuille('Devis', a2, [28, 12, 62, 8, 14, 10, 14]);
    }
    var buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
    dl.save({ filename: nomFichier().replace(/\.pdf$/, '.xlsx'), data: new Blob([buf]) }).then(function () {
      pdfMsg('Fichier Excel enregistré.');
    }, function (e) {
      if (e && e.code === 'declined') pdfMsg('Export annulé.'); else pdfMsg("Impossible d'enregistrer le fichier Excel.", true);
    });
  }

  /* ---------- Export Excel de tous les devis ---------- */
  function exporterRegistre() {
    sauvMsg('');
    if (!quotes.length) { sauvMsg("Il n'y a encore aucun devis à exporter."); return; }
    if (!window.XLSX) { sauvMsg("La bibliothèque Excel ne s'est pas chargée. Recharge la page.", true); return; }
    if (!dl) { sauvMsg("L'enregistrement de fichier n'est pas disponible dans cette vue.", true); return; }
    var X = window.XLSX, wb = X.utils.book_new();
    var tri = quotes.slice().sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) || String(a.num || '').localeCompare(String(b.num || '')); });
    function num(v, fmt) { var c = { t: 'n', v: v }; if (fmt) c.z = fmt; return c; }
    var EUR = '#,##0.00 "€"';
    var tete = ['N° devis', 'Date', 'Statut', 'Modèle', 'Affaire n°', 'Commande', "Chargé d'affaires", 'Lieu / commune', 'Lignes chiffrées', 'Total (€)',
      'Zone ENEDIS', 'Prix du point forage (€)', 'Prix du point détection (€)', 'Points forage (revalorisés)', 'Points détection (revalorisés)', 'Total forage (€)', 'Total détection (€)',
      'Objet', 'Diamètre', 'Longueur (m)', 'Notes', 'Signature client', 'Date signature client', 'Signature For-Drill', 'Date signature For-Drill',
      'Plans joints', 'Destinataire mail', 'Objet du mail', 'Dernière modification'];
    var rows = [tete], lignes = [['N° devis', 'Date', 'Affaire n°', 'Modèle', 'Chapitre / zone', 'Code', 'Désignation', 'Unité', 'Quantité', 'Prix (€) ou points', 'Total (€) ou points']];
    var totGen = 0, nbL = 0;
    tri.forEach(function (q) {
      var en = modeleDe(q) === 'enedis', c = calc(q), e = q.e || {}, T2 = en ? FE.totals(q, ENE) : null, s = q.sig || {};
      var plans = (q.imgs || []).filter(Boolean).length;
      totGen += c.total; nbL += c.lines;
      rows.push([q.num || '', q.date ? F.fmtDate(q.date) : '', libStatut(q), libModele(q), q.affaire || '', q.commande || '', en ? (e.charge || '') : (q.charge || ''), q.lieu || '', num(c.lines), num(c.total, EUR),
        en ? (e.zone || '') : '', en ? num(Number(e.prixForage) || 0) : '', en ? num(Number(e.prixDetection) || 0) : '',
        en ? num(Math.round(T2.forage.points * 100) / 100) : '', en ? num(Math.round(T2.detection.points * 100) / 100) : '', en ? num(T2.forage.euros, EUR) : '', en ? num(T2.detection.euros, EUR) : '',
        en ? (e.objet || '') : '', en ? (e.diam || '') : '', en ? num(Number(e.longueur) || 0) : '', q.notes || '',
        s.client ? (s.client.nom || 'signé') : '', s.client ? (s.client.date || '') : '', s.ent ? (s.ent.nom || 'signé') : '', s.ent ? (s.ent.date || '') : '',
        plans ? plans + (plans > 1 ? ' images' : ' image') : '', (q.mail && q.mail.to) || '', (q.mail && q.mail.objet) || '', q.updated ? new Date(q.updated).toLocaleString('fr-FR') : '']);
      if (en) {
        var feu = '', chap = '';
        CAT_E.forEach(function (r) {
          if (r.k === 'bord') { feu = r.t.indexOf('Forage') === 0 ? 'Forage' : 'Détection'; return; }
          if (r.k === 'chap') { chap = r.t; return; }
          if (r.k !== 'item') return;
          var n = Number(q.qty && q.qty[r.code]); if (!(n > 0)) return;
          lignes.push([q.num || '', q.date ? F.fmtDate(q.date) : '', q.affaire || '', libModele(q), feu + ' · ' + chap, String(r.code), r.t, r.u || '', num(n), r.adm ? 'ADM' : num(r.pts), r.adm ? '' : num(r.pts * n)]);
        });
      } else {
        var ch = '';
        (modeleDe(q) === 'prive' ? CAT_P : CAT_G).forEach(function (r) {
          if (r.k === 'chap') { ch = r.t; return; }
          if (r.k !== 'item') return;
          var n = Number(q.qty && q.qty[r.code]); if (!(n > 0)) return;
          var pq = modeleDe(q) === 'prive' ? prixDe(q, r) : r.p;
          lignes.push([q.num || '', q.date ? F.fmtDate(q.date) : '', q.affaire || '', libModele(q), ch, String(r.num || r.code), r.t, r.u || '', num(n), pq == null ? 'pas chiffré' : num(pq, EUR), pq == null ? '' : num(Math.round(n * pq * 100) / 100, EUR)]);
        });
      }
    });
    var tr = tete.map(function () { return ''; }); tr[0] = 'TOTAL'; tr[8] = num(nbL); tr[9] = num(Math.round(totGen * 100) / 100, EUR);
    rows.push(tr);
    var w1 = X.utils.aoa_to_sheet(rows);
    w1['!cols'] = [14, 11, 10, 18, 14, 14, 18, 22, 9, 13, 8, 12, 12, 13, 13, 13, 13, 20, 14, 10, 40, 18, 12, 18, 12, 12, 26, 34, 18].map(function (w) { return { wch: w }; });
    w1['!freeze'] = { xSplit: 1, ySplit: 1 }; w1['!autofilter'] = { ref: 'A1:' + X.utils.encode_col(tete.length - 1) + (rows.length - 1) };
    X.utils.book_append_sheet(wb, w1, 'Devis');
    var w2 = X.utils.aoa_to_sheet(lignes);
    w2['!cols'] = [14, 11, 14, 18, 40, 11, 62, 7, 10, 16, 16].map(function (w) { return { wch: w }; });
    w2['!autofilter'] = { ref: 'A1:K' + lignes.length };
    X.utils.book_append_sheet(wb, w2, 'Lignes');
    var buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
    dl.save({ filename: 'Tableau des devis For-Drill ' + today() + '.xlsx', data: new Blob([buf]) }).then(function () {
      sauvMsg('Tableau Excel enregistré (' + quotes.length + (quotes.length > 1 ? ' devis' : ' devis') + ', ' + nbL + (nbL > 1 ? ' lignes' : ' ligne') + ').');
    }, function (e) {
      if (e && e.code === 'declined') sauvMsg('Export annulé.'); else sauvMsg("Impossible d'enregistrer le fichier Excel.", true);
    });
  }

  /* ---------- Sauvegarde ---------- */
  function sauvMsg(t, err) { var m = $('sauv-msg'); m.textContent = t; m.hidden = !t; m.classList.toggle('err', !!err); }
  function exporterDevis() {
    sauvMsg('');
    if (!quotes.length) { sauvMsg("Il n'y a encore aucun devis à sauvegarder."); return; }
    if (!dl) { sauvMsg("L'enregistrement de fichier n'est pas disponible dans cette vue. Ouvre l'appli depuis Claude, connecté à ton compte.", true); return; }
    var data = { app: 'devis-fordrill', version: 1, exporte: new Date().toISOString(), devis: quotes, tarifs: T, clients: clients };
    var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    dl.save({ filename: 'Sauvegarde devis For-Drill ' + today() + '.json', data: blob }).then(function () {
      try { localStorage.setItem(KEY_EXPORT, String(Date.now())); } catch (e) {}
      sauvMsg('Sauvegarde enregistrée (' + quotes.length + (quotes.length > 1 ? ' devis' : ' devis') + '). Mets le fichier dans ton Drive pour le garder au chaud.');
      majRappel();
    }, function (e) {
      var c = e && e.code;
      if (c === 'declined') sauvMsg('Sauvegarde annulée.');
      else sauvMsg("Impossible d'enregistrer la sauvegarde.", true);
    });
  }
  function devisValide(x) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || x.id.length > 40) return null;
    var q = {
      id: x.id, model: x.model === 'enedis' ? 'enedis' : x.model === 'prive' ? 'prive' : 'grdf', commande: String(x.commande || ''), affaire: String(x.affaire || ''),
      charge: String(x.charge || ''), lieu: String(x.lieu || ''), date: String(x.date || today()), statut: statutDe(x),
      qty: {}, imgs: [null, null], updated: Number(x.updated) || 0
    };
    if (x.region) q.region = regionDe(x);
    if (x.chargeCl != null) q.chargeCl = String(x.chargeCl).slice(0, 80);
    if (x.prix && typeof x.prix === 'object') { q.prix = {}; Object.keys(x.prix).slice(0, 500).forEach(function (k) { var v = Number(x.prix[k]); if (isFinite(v) && v >= 0) q.prix[String(k).slice(0, 40)] = v; }); if (!Object.keys(q.prix).length) delete q.prix; }
    if (x.intitule) q.intitule = String(x.intitule).slice(0, 400);
    if (x.clAdr) q.clAdr = String(x.clAdr).slice(0, 400);
    if (x.clientId) q.clientId = String(x.clientId).slice(0, 40);
    if (x.clientNom) q.clientNom = String(x.clientNom).slice(0, 120);
    if (Number(x.envoyeLe) > 0) q.envoyeLe = Number(x.envoyeLe);
    if (x.photosPdf === false) q.photosPdf = false;
    if (Array.isArray(x.photos)) {
      q.photos = [];
      x.photos.slice(0, MAX_PHOTOS).forEach(function (p) {
        if (p && typeof p.data === 'string' && /^data:image\/jpeg;base64,/.test(p.data) && p.w > 0 && p.h > 0) q.photos.push({ data: p.data, w: Number(p.w), h: Number(p.h), leg: String(p.leg || '').slice(0, 60) });
      });
    }
    if (x.num) q.num = String(x.num).slice(0, 30);
    if (x.notes) q.notes = String(x.notes).slice(0, 5000);
    if (x.sig && typeof x.sig === 'object') {
      ['client', 'ent'].forEach(function (k) {
        var s = x.sig[k];
        if (s && typeof s.data === 'string' && /^data:image\/png;base64,/.test(s.data) && s.w > 0 && s.h > 0) {
          q.sig = q.sig || {}; q.sig[k] = { data: s.data, w: Number(s.w), h: Number(s.h), nom: String(s.nom || '').slice(0, 80), date: String(s.date || '').slice(0, 10) };
        }
      });
    }
    if (x.qty && typeof x.qty === 'object') Object.keys(x.qty).forEach(function (k) { var v = Number(x.qty[k]); if (isFinite(v) && v > 0) q.qty[k] = v; });
    if (x.e && typeof x.e === 'object' && q.model === 'enedis') q.e = x.e;
    if (x.mail && typeof x.mail === 'object') q.mail = x.mail;
    if (Array.isArray(x.imgs)) [0, 1].forEach(function (i) {
      var im = x.imgs[i];
      if (im && typeof im.data === 'string' && /^data:image\/(jpeg|png);base64,/.test(im.data) && im.w > 0 && im.h > 0) {
        q.imgs[i] = { data: im.data, w: Number(im.w), h: Number(im.h) };
        if (typeof im.orig === 'string' && /^data:image\/(jpeg|png);base64,/.test(im.orig) && Array.isArray(im.shapes)) { q.imgs[i].orig = im.orig; q.imgs[i].shapes = im.shapes; }
      }
    });
    return q;
  }
  function importerDevis(file) {
    sauvMsg('');
    var rd = new FileReader();
    rd.onload = function () {
      var d;
      try { d = JSON.parse(String(rd.result)); } catch (e) { sauvMsg("Ce fichier n'est pas une sauvegarde de devis.", true); return; }
      if (!d || d.app !== 'devis-fordrill' || !Array.isArray(d.devis)) { sauvMsg("Ce fichier n'est pas une sauvegarde de devis For-Drill.", true); return; }
      var ajoutes = 0, maj = 0, ignores = 0;
      var tarifsTxt = '';
      if (d.tarifs && typeof d.tarifs === 'object') {
        var tv = tValide(d.tarifs);
        if (Object.keys(tv.grdf).length + Object.keys(tv.pts).length + Object.keys(tv.reval).length + Object.keys(tv.zones).length || tv.det != null) { T = tv; appliquerTarifs(); sauverTarifs(); tarifsTxt = ' Tarifs restaurés.'; }
      }
      if (Array.isArray(d.clients)) {
        d.clients.forEach(function (x) { var c = clientValide(x); if (c && !clients.some(function (o) { return o.id === c.id; })) clients.push(c); });
        sauverClients(); remplirClients();
      }
      d.devis.forEach(function (x) {
        var q = devisValide(x); if (!q) { ignores++; return; }
        var i = -1; quotes.forEach(function (o, k) { if (o.id === q.id) i = k; });
        if (i < 0) { quotes.push(q); ajoutes++; }
        else if ((q.updated || 0) > (quotes[i].updated || 0)) { if (cur === quotes[i]) cur = q; quotes[i] = q; maj++; }
        else ignores++;
      });
      try { localStorage.setItem(KEY, JSON.stringify(quotes)); showStockMsg(''); } catch (e) { showStockMsg("Le téléphone n'a plus de place pour tout restaurer. Supprime d'anciens devis puis recommence."); }
      renderListes();
      sauvMsg(ajoutes + ' devis ajouté' + (ajoutes > 1 ? 's' : '') + ', ' + maj + ' mis à jour, ' + ignores + ' ignoré' + (ignores > 1 ? 's' : '') + ' (déjà à jour).' + tarifsTxt);
    };
    rd.onerror = function () { sauvMsg('Lecture du fichier impossible.', true); };
    rd.readAsText(file);
  }

  /* ---------- Mail ---------- */
  function typeEstim() { return model === 'enedis' ? 'ENEDIS ' + regionDe(cur) : 'forage dirigé'; }
  function mailObjetDefaut() {
    var s = 'Estimation ' + typeEstim();
    if (cur.affaire) s += ' - Affaire ' + cur.affaire;
    if (cur.lieu) s += ' - ' + cur.lieu;
    if (cur.commande && model === 'grdf') s += ' - Commande ' + cur.commande;
    return s;
  }
  function mailCorpsDefaut() {
    var ref = [];
    if (cur.affaire) ref.push('affaire ' + cur.affaire);
    if (cur.commande && model === 'grdf') ref.push('commande ' + cur.commande);
    if (cur.lieu) ref.push((model === 'enedis' ? 'commune : ' : 'lieu : ') + cur.lieu);
    var nom = nomUsuel(model === 'enedis' ? (cur.e && cur.e.charge) : cur.charge) || 'Yoann VIDONI';
    var l = ['Bonjour,', '', "Veuillez trouver ci-joint l'estimation " + (model === 'enedis' ? 'de coût' : 'de forage dirigé') + (ref.length ? ' (' + ref.join(', ') + ')' : '') + '.', '', 'Je reste à votre disposition pour toute précision.', '', 'Cordialement,', '',
      nom, "Chargé d'affaires", 'For-Drill - Forage dirigé', '336-452 Impasse des Artisans, 84170 Monteux',
      'Mobile : +33 (0)7 89 27 98 61 - Standard : +33 (0)4 90 60 05 11', 'vidoni@for-drill.com'];
    return l.join('\n');
  }
  function renderMail() {
    var m = cur.mail || {};
    $('m-to').value = m.to || '';
    $('m-objet').value = m.objet != null ? m.objet : mailObjetDefaut();
    $('m-corps').value = m.corps != null ? m.corps : mailCorpsDefaut();
    majLienMail();
    renderDest(); majMem();
  }
  function majLienMail() {
    var crlf = function (s) { return s.replace(/\r?\n/g, '\r\n'); };
    $('m-ouvrir').href = 'mailto:' + encodeURIComponent($('m-to').value.trim()) +
      '?subject=' + encodeURIComponent($('m-objet').value) + '&body=' + encodeURIComponent(crlf($('m-corps').value));
  }
  function mailMsg(t, err) {
    var m = $('m-msg'); m.textContent = t; m.hidden = !t; m.classList.toggle('err', !!err);
  }
  function copierMail() {
    var t = 'Objet : ' + $('m-objet').value + '\n\n' + $('m-corps').value;
    var secours = function () {
      var ta = $('m-corps'); ta.focus(); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      mailMsg(ok ? "Message copié (sans l'objet)." : 'Copie impossible : sélectionne le texte et copie-le à la main.', !ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { mailMsg('Objet et message copiés.'); }, secours);
    } else secours();
  }

  /* ---------- Démarrage ---------- */
  function remplirListes() {
    document.querySelectorAll('select[data-e]').forEach(function (s) {
      (OPTS[s.dataset.e] || []).forEach(function (o) {
        var op = document.createElement('option'); op.value = o; op.textContent = o; s.appendChild(op);
      });
    });
    var g = $('f-charge');
    [''].concat(OPTS.charge).forEach(function (o) { var op = document.createElement('option'); op.value = o; op.textContent = o || '— Choisir —'; g.appendChild(op); });
  }
  function onChampE(e) {
    if (!cur || model !== 'enedis') return;
    var k = e.target.dataset.e, v = e.target.value;
    if (NUM_E[k]) {
      var n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
      v = isFinite(n) && v !== '' ? n : '';
    }
    cur.e[k] = v;
    if (k === 'zone') {
      cur.e.prixForage = prixZone(cur, v) || cur.e.prixForage;
      $('e-prixf').value = decStr(cur.e.prixForage);
    }
    majBarre(); saveSoon();
  }

  function init() {
    loadAll();
    chargerTarifs();
    chargerFavs();
    chargerDests();
    chargerClients();
    remplirListes();
    remplirClients();
    setModel('grdf');
    brancherPlus();

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vue]');
      if (b) { montrer(b.dataset.vue); return; }
      var g = e.target.closest('[data-goto]');
      if (g) { setTab(g.dataset.goto); return; }
      var dz = e.target.closest('[data-dessin]');
      if (dz) { dessiner(Number(dz.dataset.dessin)); return; }
      var s = e.target.closest('[data-sup-img]');
      if (s && cur) { cur.imgs[Number(s.dataset.supImg)] = null; renderPlans(); saveNow(); }
    });
    ['btn-nouveau', 'btn-nouveau2'].forEach(function (id) { $(id).addEventListener('click', function () { $('choix').hidden = false; }); });
    $('stat').addEventListener('click', function (e) {
      var s = e.target.closest('[data-st]');
      if (s && statCible) {
        poserStatut(statCible, s.dataset.st); statCible.updated = Date.now();
        if (cur === statCible) $('f-statut').value = statCible.statut;
        saveNow(); $('stat').hidden = true; statCible = null; renderListes();
      } else if (e.target.closest('#stat-ouvrir')) {
        var q = statCible; $('stat').hidden = true; statCible = null; if (q) ouvrir(q);
      } else if (e.target.closest('[data-fermer-stat]')) { $('stat').hidden = true; statCible = null; }
    });
    $('choix').addEventListener('click', function (e) {
      var n = e.target.closest('[data-new]');
      if (n) {
        $('choix').hidden = true;
        ouvrir(n.dataset.new === 'grdf' ? newQuote('grdf') : n.dataset.new === 'prive' ? newQuote('prive') : newQuote('enedis', n.dataset.new), 'infos');
      } else if (e.target.closest('[data-fermer-choix]')) $('choix').hidden = true;
    });
    document.querySelectorAll('.onglets button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });
    $('barre-btn').addEventListener('click', function () { setTab('recap'); });
    $('btn-pdf').addEventListener('click', genererPdf);
    if (navigator.share) { $('btn-partager').hidden = false; $('btn-partager').addEventListener('click', partagerPdf); }
    $('btn-export').addEventListener('click', exporterDevis);
    $('btn-export-xlsx').addEventListener('click', exporterRegistre);
    $('imp-file').addEventListener('change', function (e) { var f = e.target.files && e.target.files[0]; if (f) importerDevis(f); e.target.value = ''; });
    function versStatut(e) {
      var tr = e.target.closest('tr[data-f]'); if (!tr) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); listeFiltre = tr.dataset.f; listeRech = ''; $('l-recherche').value = ''; montrer('devis');
    }
    $('v-tarifs').addEventListener('input', tSaisie);
    $('v-tarifs').addEventListener('click', tClic);
    $('recap-accueil-corps').addEventListener('click', versStatut);
    $('recap-accueil-corps').addEventListener('keydown', versStatut);
    $('l-recherche').addEventListener('input', function (e) { listeRech = e.target.value; renderListes(); });
    $('l-filtres').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { listeFiltre = b.dataset.f; renderListes(); } });
    $('f-num').addEventListener('input', function (e) { if (cur) { cur.num = e.target.value.trim(); saveSoon(); } });
    $('f-notes').addEventListener('input', function (e) { if (cur) { cur.notes = e.target.value; saveSoon(); } });
    $('btn-xlsx').addEventListener('click', exporterXlsx);
    $('sig-bloc').addEventListener('click', function (e) {
      var s = e.target.closest('[data-sig]'), x = e.target.closest('[data-sig-eff]');
      if (s) signer(s.dataset.sig);
      if (x && cur && cur.sig) { delete cur.sig[x.dataset.sigEff]; renderSig(); saveSoon(); }
    });
    $('m-dest').addEventListener('click', function (e) {
      var x = e.target.closest('[data-dx]'), c = e.target.closest('[data-d]');
      if (x) { dests = dests.filter(function (d) { return d !== x.dataset.dx; }); sauverDests(); renderDest(); majMem(); return; }
      if (c) { $('m-to').value = c.dataset.d; $('m-to').dispatchEvent(new Event('input', { bubbles: true })); dests = [c.dataset.d].concat(dests.filter(function (d) { return d !== c.dataset.d; })); sauverDests(); renderDest(); }
    });
    $('m-mem').addEventListener('click', function () {
      var v = $('m-to').value.trim();
      if (emailOk(v) && dests.indexOf(v) < 0) { dests.unshift(v); dests = dests.slice(0, 30); sauverDests(); renderDest(); majMem(); mailMsg('Adresse mémorisée.'); }
    });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-mic]'); if (b) dicter(b); });
    $('f-statut').addEventListener('change', function (e) { if (cur) { poserStatut(cur, e.target.value); saveSoon(); } });
    $('btn-favs').addEventListener('click', function () { favMode = !favMode; $('recherche').value = ''; afficherRecherche(); });
    $('rappel-sauv').addEventListener('click', function () { montrer('devis'); });
    $('m-to').addEventListener('input', function (e) { if (!cur) return; majMem(); cur.mail = cur.mail || {}; cur.mail.to = e.target.value; majLienMail(); saveSoon(); });
    $('m-objet').addEventListener('input', function (e) { if (!cur) return; cur.mail = cur.mail || {}; cur.mail.objet = e.target.value; majLienMail(); saveSoon(); });
    $('m-corps').addEventListener('input', function (e) { if (!cur) return; cur.mail = cur.mail || {}; cur.mail.corps = e.target.value; majLienMail(); saveSoon(); });
    $('m-ouvrir').addEventListener('click', function () {
      if (cur && statutDe(cur) === 'envoye') { cur.envoyeLe = Date.now(); saveNow(); return; }
      if (!cur || statutDe(cur) !== 'brouillon') return;
      poserStatut(cur, 'envoye'); $('f-statut').value = 'envoye'; saveNow();
      mailMsg('Le devis est passé en « Envoyé ». Pense à joindre le PDF dans ta messagerie.');
    });
    $('m-copier').addEventListener('click', copierMail);
    $('m-reset').addEventListener('click', function () {
      if (!cur) return;
      if (cur.mail) { delete cur.mail.objet; delete cur.mail.corps; }
      renderMail(); saveSoon(); mailMsg('Texte automatique remis.');
    });

    ['commande', 'affaire', 'charge', 'chargeCl', 'lieu', 'date', 'intitule', 'clAdr'].forEach(function (k) {
      $('f-' + k).addEventListener('input', function (e) { if (!cur) return; cur[k] = e.target.value; majTitre(); saveSoon(); });
    });
    document.querySelectorAll('[data-e]').forEach(function (f) {
      f.addEventListener('input', onChampE);
      f.addEventListener('change', onChampE);
    });
    var p = $('p-postes');
    p.addEventListener('click', onPostes);
    p.addEventListener('input', onPostes);
    p.addEventListener('focusout', onPostes);
    $('recherche').addEventListener('input', function () { if ($('recherche').value.trim()) favMode = false; afficherRecherche(); });
    $('carte-gps').addEventListener('click', positionGps);
    $('f-lieu').addEventListener('input', majCarte);
    [0, 1].forEach(function (i) {
      ['img-', 'cam-'].forEach(function (p) {
        $(p + i).addEventListener('change', function (e) {
          var f = e.target.files && e.target.files[0];
          if (f && cur) lireImage(f, i);
          e.target.value = '';
        });
      });
    });
    window.addEventListener('pagehide', function () { clearTimeout(saveTimer); saveNow(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { clearTimeout(saveTimer); saveNow(); } });

    var h = location.hash.slice(1);
    if (h === 'editeur') {
      var id = null; try { id = localStorage.getItem(KEY_CUR); } catch (e) {}
      var q = quotes.filter(function (x) { return x.id === id; })[0];
      if (q) ouvrir(q); else montrer('devis');
    } else montrer(h);
    window.addEventListener('hashchange', function () {
      var n = location.hash.slice(1);
      if (n !== 'editeur' || cur) montrer(n);
    });

    /* Hors de Claude : enregistrement par le navigateur et dictée du téléphone */
    dl = {
      save: function (o) {
        return new Promise(function (ok, ko) {
          try {
            var file = new File([o.data], o.filename, { type: o.data.type || 'application/octet-stream' });
            var u = URL.createObjectURL(file), a = document.createElement('a');
            a.href = u; a.download = o.filename; a.style.display = 'none'; document.body.appendChild(a); a.click();
            setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
            ok();
          } catch (e) { ko(e); }
        });
      }
    };
    (function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return;
      var rec = null, actif = false, fin = [], etat = [];
      function emit(s) { etat.forEach(function (f) { f({ state: s }); }); }
      initDictee({
        onFinal: function (f) { fin.push(f); },
        onState: function (f) { etat.push(f); },
        active: function () { return actif; },
        stop: function () { if (rec) try { rec.stop(); } catch (e) {} },
        start: function () {
          return new Promise(function (ok, ko) {
            try {
              rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = false; rec.continuous = false;
              rec.onstart = function () { actif = true; emit('listening'); ok(); };
              rec.onresult = function (e) {
                for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { var t = e.results[i][0].transcript; fin.forEach(function (f) { f({ text: (/^\s/.test(t) ? '' : ' ') + t }); }); }
              };
              rec.onerror = function (e) { actif = false; emit('idle'); ko(e); };
              rec.onend = function () { actif = false; emit('idle'); };
              rec.start();
            } catch (e) { ko(e); }
          });
        }
      });
    })();
    if (window.claude && typeof window.claude.use === 'function') {
      try { window.claude.use('downloads').then(function (d) { dl = d || null; }, function () { dl = null; }); } catch (e) {}
      try { window.claude.use('dictation').then(initDictee, function () {}); } catch (e) {}
    }
  }
  init();
})();
