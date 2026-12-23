/* Estimation ENEDIS (AFC et AUVERGNE, même barème) : barème en points (feuilles Forage et Détection).
   ENE.totals(quote, DATA) calcule points et euros ; ENE.build(jsPDF, quote, DATA, assets) fabrique le PDF.
   quote.e = { salut, intro, nb1, objet, nb2, diam, longueur, cloture, imgTitre, prixForage, prixDetection } */
(function (root) {
  var BLEU_T = [47, 85, 151];
  var L1 = [141, 180, 226], L2 = [252, 213, 180], L3F = [253, 233, 217], L3D = [220, 230, 241];
  var ROUGE = [192, 0, 0];

  function F() { return root.FD_PDF || (typeof require !== 'undefined' ? require('./pdf.js') : null); }
  function clean(s) {
    return String(s == null ? '' : s).replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[\u202f\u00a0]/g, ' ');
  }
  function n2(n) { return clean(Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 })); }
  function qOf(quote, code) { var q = Number(quote.qty && quote.qty[code]); return q > 0 ? q : 0; }

  function sheetTotals(quote, DATA, key) {
    var rows = DATA[key].rows, raw = {}, lines = 0;
    rows.forEach(function (r) {
      if (r.k !== 'item') return;
      var q = qOf(quote, r.code);
      if (!q) return;
      lines++;
      if (r.pts != null) raw[r.g] = (raw[r.g] || 0) + r.pts * q;
    });
    var points = 0, groups = {};
    rows.forEach(function (r) {
      if (r.k !== 'reval') return;
      var v = (raw[r.g] || 0) * r.rate;
      groups[r.g] = { raw: raw[r.g] || 0, rev: v };
      points += v;
    });
    var e = quote.e || {};
    var prix = Number(key === 'forage' ? e.prixForage : e.prixDetection) || 0;
    return { lines: lines, groups: groups, points: points, prix: prix, euros: Math.round(points * prix * 100) / 100 };
  }
  function totals(quote, DATA) {
    var f = sheetTotals(quote, DATA, 'forage'), d = sheetTotals(quote, DATA, 'detection');
    return { forage: f, detection: d, total: Math.round((f.euros + d.euros) * 100) / 100, lines: f.lines + d.lines };
  }

  var FOOT = [
    'FOR-DRILL - 336-452 Impasse des Artisans - 84170 MONTEUX',
    'Tél : 04 90 60 05 11 - Fax : 04 90 60 55 05 - E.mail : contact@for-drill.com',
    'SASU au capital de 300000 € - SIRET 797 544 145 00031 - NAF 4313Z - TVA FR86797544145'
  ];

  function drawEstimate(doc, key, quote, DATA, assets) {
    var P = F(), e = quote.e || {};
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    var BOTTOM = 20;
    var S = DATA[key], T = sheetTotals(quote, DATA, key);

    // En-tête : infos à gauche, logo ENEDIS à droite
    try { doc.addImage(assets.enedis, 'JPEG', W - 10 - 48, 8, 48, 15.1); } catch (x) {}
    try { doc.addImage(assets.fordrill, 'JPEG', 10, 5, 48, 22.7); } catch (x) {}
    var info = [
      ['N° Marché :', DATA.forage.marche],
      ['Commune :', quote.lieu || ''],
      ['N° Affaire :', quote.affaire || ''],
      ["Chargé d'affaires :", (e.chargeCl != null ? e.chargeCl : e.charge) || ''],
      ['Série :', S.serie],
      ['Date :', P.fmtDate(quote.date)],
      ['N° Devis estimatif :', quote.num || '']
    ].filter(function (r) { return r[0] !== 'N° Devis estimatif :' || r[1]; });
    doc.setFontSize(9);
    info.forEach(function (r, i) {
      var y = 33 + i * 4.8;
      doc.setFont('helvetica', 'bold'); doc.setTextColor(BLEU_T[0], BLEU_T[1], BLEU_T[2]);
      doc.text(clean(r[0]), 10, y);
      doc.setTextColor(0);
      var v = clean(r[1]);
      doc.text(v, 50, y);
      if (v) doc.line(50, y + 0.8, 50 + doc.getTextWidth(v), y + 0.8);
    });

    // Lettre d'introduction
    var y = quote.num ? 68 : 63;
    doc.setFontSize(8.5); doc.setTextColor(0);
    function t(txt, x, yy, bold, align) {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(clean(txt), x, yy, align ? { align: align } : undefined);
    }
    t(e.salut || 'Monsieur, bonjour', 10, y); y += 5;
    t(e.intro || '', 10, y); y += 5;
    t('pour la réalisation', 10, y); t(e.nb1 || 'de 1', 40, y); t(e.objet || '', 50, y, true); y += 4.6;
    t('destiné à la pose', 10, y); t(e.nb2 || 'de 1', 40, y); t(e.diam || '', 50, y, true); y += 4.6;
    t("sur une longueur d'environ ", 10, y);
    var lw = doc.getTextWidth("sur une longueur d'environ ");
    t((e.longueur || '') + ' ml', 10 + lw, y, true);
    t('.', 10 + lw + doc.getTextWidth((e.longueur || '') + ' ml'), y); y += 4.6;
    t(e.cloture || '', 10, y); y += 4.6;
    t('Cordialement.', 10, y); y += 5;
    t(e.charge ? e.charge.split(' ').reverse().join(' ') : '', W - 14, y, true, 'right');
    // Nom affiché comme dans le modèle : « Prénom NOM »
    y += 4;

    // Tableau
    var body = [];
    var pend = { h1: null, h2: null, h3: null }, done = { h1: true, h2: true, h3: true };
    var emittedInGroup = {};
    function span(text, fill, bold, size, align) {
      return [{ content: clean(text), colSpan: 6, styles: { fillColor: fill, fontStyle: bold ? 'bold' : 'normal', fontSize: size || 8, halign: align || 'center', textColor: 0 } }];
    }
    S.rows.forEach(function (r) {
      if (r.k === 'h1') { pend.h1 = r; pend.h2 = null; pend.h3 = null; done.h1 = false; done.h2 = true; done.h3 = true; }
      else if (r.k === 'h2') { pend.h2 = r; pend.h3 = null; done.h2 = false; done.h3 = true; }
      else if (r.k === 'h3') { pend.h3 = r; done.h3 = false; }
      else if (r.k === 'item') {
        var q = qOf(quote, r.code);
        if (!q) return;
        if (pend.h1 && !done.h1) { body.push(span(pend.h1.t, L1, true, 8.5)); done.h1 = true; }
        if (pend.h2 && !done.h2) { body.push(span(pend.h2.t, L2, true, 8)); done.h2 = true; }
        if (pend.h3 && !done.h3) { body.push(span(pend.h3.t, key === 'forage' ? L3F : L3D, true, 8, 'left')); done.h3 = true; }
        emittedInGroup[r.g] = true;
        body.push([
          { content: r.code, styles: { halign: 'center' } },
          clean(r.t),
          { content: clean(r.u), styles: { halign: 'center' } },
          { content: r.pts == null ? 'ADM' : n2(r.pts), styles: { halign: 'center' } },
          { content: n2(q), styles: { halign: 'center', fontStyle: 'bold' } },
          { content: r.pts == null ? '' : n2(r.pts * q), styles: { halign: 'center' } }
        ]);
      } else if (r.k === 'reval') {
        if (!emittedInGroup[r.g]) return;
        body.push([
          { content: clean(r.t), colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', textColor: ROUGE, fontSize: 7.5 } },
          { content: fmt2(T.groups[r.g].rev), styles: { halign: 'center', fontStyle: 'bold' } }
        ]);
      }
    });
    if (!body.length) body.push([{ content: 'Aucune ligne chiffrée.', colSpan: 6, styles: { halign: 'center', fontStyle: 'italic' } }]);
    function fmt2(n) { return clean(Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
    var blank = { content: '', colSpan: 3, styles: { lineWidth: 0, fillColor: false } };
    function tot(label, val) {
      return [blank, { content: label, colSpan: 2, styles: { fillColor: BLEU_T, textColor: 255, fontStyle: 'bold', halign: 'center' } }, { content: val, styles: { halign: 'center', fontStyle: 'bold' } }];
    }
    body.push(tot('Total points', fmt2(T.points)));
    body.push(tot('Prix de point', Number(T.prix).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })));
    body.push(tot('Total Euros', fmt2(T.euros) + ' €'));

    doc.autoTable({
      startY: y,
      head: [['N° Service', 'Désignation Services', 'Unité', 'Nombre de points', 'Quantité', 'Total points']],
      body: body, theme: 'grid', showHead: 'everyPage',
      margin: { left: 10, right: 10, top: 14, bottom: BOTTOM },
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.1, lineColor: [150, 150, 150], lineWidth: 0.2, textColor: 0, valign: 'middle', overflow: 'linebreak' },
      headStyles: { fillColor: BLEU_T, textColor: 255, fontStyle: 'bold', halign: 'center', fontSize: 8 },
      columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 82 }, 2: { cellWidth: 14 }, 3: { cellWidth: 24 }, 4: { cellWidth: 22 }, 5: { cellWidth: 26 } },
      rowPageBreak: 'avoid'
    });

    // Vue du projet + acceptation
    var imgs = (quote.imgs || []).filter(function (i) { return i && i.data; });
    var BOX_H = 42, BOX_Y = H - BOTTOM - BOX_H;
    function acceptation(top) {
      var GAP = 6, bw = (W - 20 - GAP) / 2, sg = quote.sig || {};
      [['ENEDIS', 'client', 10], ['FOR-DRILL', 'ent', 10 + bw + GAP]].forEach(function (z) {
        var x0 = z[2], who = sg[z[1]];
        doc.setDrawColor(31, 111, 190); doc.setLineWidth(0.4);
        if (doc.setLineDashPattern) doc.setLineDashPattern([3, 1.5, 0.6, 1.5], 0);
        doc.roundedRect(x0, top, bw, BOX_H, 4, 4);
        if (doc.setLineDashPattern) doc.setLineDashPattern([], 0);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(0);
        doc.text(z[0], x0 + bw / 2, top + 6, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        doc.text(z[0] === 'ENEDIS' ? 'Acceptation du devis estimatif, signature et cachet' : 'Signature et cachet', x0 + bw / 2, top + 10.5, { align: 'center' });
        if (who && who.data && who.w && who.h) {
          var bx = x0 + 4, by = top + 13, bwi = bw - 8, bh = BOX_H - 13 - 11;
          var iw = bwi, ih = iw * who.h / who.w;
          if (ih > bh) { ih = bh; iw = ih * who.w / who.h; }
          try { doc.addImage(who.data, 'PNG', bx + (bwi - iw) / 2, by + (bh - ih) / 2, iw, ih); } catch (x) {}
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(0);
          doc.text(clean('Nom : ' + (who.nom || '') + (who.date ? '  Date : ' + P.fmtDate(who.date) : '')), x0 + 4, top + BOX_H - 4);
        } else {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
          doc.text('Nom :', x0 + 4, top + BOX_H - 4); doc.text('Date :', x0 + bw / 2, top + BOX_H - 4);
          doc.setTextColor(0);
        }
      });
      doc.setDrawColor(0);
    }
    if (imgs.length) {
      doc.addPage();
      var TOP = 14;
      doc.setFillColor(255, 255, 255); doc.setDrawColor(0); doc.setLineWidth(0.3);
      doc.rect(10, TOP, W - 20, 7);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(BLEU_T[0], BLEU_T[1], BLEU_T[2]);
      doc.text(clean(e.imgTitre || 'Vue du projet de forage'), W / 2, TOP + 5, { align: 'center' });
      var yy = TOP + 10, avail = BOX_Y - 6 - yy - 4 * (imgs.length - 1), maxH = avail / imgs.length;
      imgs.forEach(function (im) {
        var w = W - 20, h = w * im.h / im.w;
        if (h > maxH) { h = maxH; w = h * im.w / im.h; }
        try { doc.addImage(im.data, 'JPEG', (W - w) / 2, yy, w, h); } catch (x) {}
        yy += h + 4;
      });
      acceptation(BOX_Y);
    } else {
      var fy = doc.lastAutoTable.finalY + 10;
      if (fy + BOX_H > H - BOTTOM) { doc.addPage(); fy = 20; }
      acceptation(fy);
    }
  }

  function build(jsPDF, quote, DATA, assets) {
    var doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    var T = totals(quote, DATA);
    var keys = [];
    if (T.forage.lines) keys.push('forage');
    if (T.detection.lines) keys.push('detection');
    if (!keys.length) keys.push('forage');
    keys.forEach(function (k, i) { if (i) doc.addPage(); drawEstimate(doc, k, quote, DATA, assets); });
    if (root.FD_ANNEXE) root.FD_ANNEXE.ajouter(doc, quote, { top: 14, bottom: 20, bleu: [47, 85, 151] });
    var n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(150, 150, 150);
      FOOT.forEach(function (l, i) { doc.text(clean(l), W / 2, H - 13 + i * 3.4, { align: 'center' }); });
      doc.setTextColor(60, 60, 60);
      doc.text(p + ' / ' + n, W - 10, H - 6, { align: 'right' });
    }
    return doc;
  }

  var api = { totals: totals, sheetTotals: sheetTotals, build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FD_ENE = api;
})(typeof window !== 'undefined' ? window : globalThis);
