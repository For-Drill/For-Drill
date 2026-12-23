/* Génération du PDF « Estimation forage dirigé » (jsPDF + autoTable).
   buildPdf(jsPDF, quote, catalogue, assets) renvoie le document jsPDF.
   quote = { commande, affaire, charge, lieu, date: 'AAAA-MM-JJ', qty: {code: nombre}, imgs: [{data, w, h}, ...] } */
(function (root) {
  var BLEU = [31, 111, 190];
  var VIOLET = [112, 48, 160];
  var GRIS_CHAP = [166, 166, 166];
  var GRIS_SUB = [217, 217, 217];
  var ORANGE = [200, 70, 20];
  var ROUGE = [192, 0, 0];

  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/≤/g, '<=').replace(/≥/g, '>=')
      .replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
      .replace(/[\u202f\u00a0]/g, ' ');
  }
  function fmt(n, d) {
    d = d == null ? 2 : d;
    return clean(Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  }
  function fmtQty(n) {
    return clean(Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 3 }));
  }
  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  function selectedTotal(quote, catalogue) {
    var t = 0, n = 0;
    catalogue.forEach(function (r) {
      if (r.k !== 'item' || r.p == null) return;
      var q = Number(quote.qty && quote.qty[r.code]);
      if (q > 0) { t += q * r.p; n++; }
    });
    return { total: Math.round(t * 100) / 100, lines: n };
  }

  function drawHeader(doc, assets) {
    var W = doc.internal.pageSize.getWidth();
    try { doc.addImage(assets.fordrill, 'JPEG', 10, 6, 36, 17); } catch (e) {}
    try { doc.addImage(assets.grdf, 'PNG', W - 10 - 27, 6, 27, 16); } catch (e) {}
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(15);
    doc.setTextColor(BLEU[0], BLEU[1], BLEU[2]);
    doc.text('ESTIMATION FORAGE DIRIGÉ', W / 2, 16, { align: 'center' });
  }

  function drawFooter(doc, page, total) {
    var W = doc.internal.pageSize.getWidth();
    var H = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(BLEU[0], BLEU[1], BLEU[2]);
    var lines = [
      'FOR-DRILL - 336-452 Impasse des Artisans - 84170 MONTEUX',
      'Tél : 04 90 60 05 11 - Fax : 04 90 60 55 05  E.mail : contact@for-drill.com',
      'SARLU au capital de 300000 € - SIRET 797 544 145 00023 - NAF 4313Z - TVA FR86797544145'
    ];
    lines.forEach(function (l, i) { doc.text(clean(l), W / 2, H - 13 + i * 3.4, { align: 'center' }); });
    doc.setTextColor(60, 60, 60);
    doc.text(page + ' / ' + total, W - 10, H - 6, { align: 'right' });
  }

  function sigImage(doc, who, x, y, w, h) {
    if (!who || !who.data || !who.w || !who.h) return;
    var iw = w, ih = iw * who.h / who.w;
    if (ih > h) { ih = h; iw = ih * who.w / who.h; }
    try { doc.addImage(who.data, 'PNG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); } catch (e) {}
  }
  function signatureBlock(doc, y, sig) {
    sig = sig || {};
    var W = doc.internal.pageSize.getWidth();
    var x = 30, w = W - 60, h = 34;
    function box(top, title, withDate, dateText, who) {
      doc.setDrawColor(0); doc.setLineWidth(0.3);
      doc.rect(x, top, w, h);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(0);
      doc.text(title, x + w / 2, top + 6, { align: 'center' });
      var tw = doc.getTextWidth(title);
      doc.line(x + w / 2 - tw / 2, top + 7, x + w / 2 + tw / 2, top + 7);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      doc.text(clean('Nom : ' + (who && who.nom ? who.nom : '')), x + 6, top + 15);
      doc.text('Date : ' + (who && who.date ? fmtDate(who.date) : (withDate ? dateText : '')), x + 6, top + 22);
      doc.text('Signature :', x + 6, top + 29);
      sigImage(doc, who, x + 32, top + 10, w - 40, h - 12);
    }
    box(y, 'ACCORD REPRESENTANT DU DISTRIBUTEUR GAZ', false, '', sig.client);
    box(y + h + 8, 'REPRESENTANT DU TITULAIRE', true, fmtDate(doc.__date), sig.ent);
    return y + 2 * h + 8;
  }

  function buildPdf(jsPDF, quote, catalogue, assets) {
    var doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.__date = quote.date;
    var W = doc.internal.pageSize.getWidth();
    var H = doc.internal.pageSize.getHeight();
    var TOP = 28, BOTTOM = 20;

    function prenomNom(c) { var m = String(c || '').split(' '); if (m.length > 1) m.unshift(m.pop()); return m.join(' '); }
    // Bloc d'informations
    var info = [
      ['Titulaire :', 'FOR-DRILL N°60027680'],
      ['Marché :', 'D40BTGACG0 - SE AURA & PACA forage dirigé complexe'],
      ['Commande :', quote.commande || ''],
      ['Affaire n° :', quote.affaire || ''],
      ["Chargé d'affaires :", (quote.chargeCl != null ? quote.chargeCl : quote.charge) || ''],
      ['Lieu :', quote.lieu || ''],
      ['Devis estimatif n° :', quote.num || ''],
      ["Chargé For-Drill :", quote.chargeCl != null ? prenomNom(quote.charge) : '']
    ].filter(function (r) { return (r[0] !== 'Devis estimatif n° :' && r[0] !== "Chargé For-Drill :") || r[1]; }).map(function (r) { return [clean(r[0]), clean(r[1])]; });
    doc.autoTable({
      startY: TOP, body: info, theme: 'grid',
      margin: { left: 10, right: 10, top: TOP, bottom: BOTTOM },
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.1, lineColor: [120, 120, 120], lineWidth: 0.2, textColor: 0 },
      columnStyles: { 0: { cellWidth: 34, textColor: BLEU }, 1: { cellWidth: 156, fontStyle: 'bold' } }
    });

    // Lignes du devis : seules les lignes chiffrées, avec leurs titres
    var body = [];
    var pend = { bord: null, chap: null, notes: [], sub: null, zone: null };
    var done = { bord: false, chap: false, notes: false, sub: false, zone: false };
    function span(text, style, first, second) {
      return [
        { content: clean(first || ''), styles: style },
        { content: clean(second || first || ''), styles: style },
        { content: clean(text), colSpan: 5, styles: style }
      ];
    }
    catalogue.forEach(function (r) {
      if (r.k === 'bord') { pend.bord = r; done.bord = false; }
      else if (r.k === 'chap') { pend.chap = r; pend.notes = []; pend.sub = null; pend.zone = null; done.chap = done.notes = done.sub = done.zone = false; }
      else if (r.k === 'note') { pend.notes.push(r); }
      else if (r.k === 'sub') { pend.sub = r; pend.zone = null; done.sub = done.zone = false; }
      else if (r.k === 'zone') { pend.zone = r; done.zone = false; }
      else if (r.k === 'item') {
        var q = Number(quote.qty && quote.qty[r.code]);
        if (!(q > 0)) return;
        if (pend.bord && !done.bord) {
          body.push([{ content: clean(pend.bord.t), colSpan: 7, styles: { fillColor: VIOLET, textColor: 255, fontStyle: 'bold', fontSize: 10, halign: 'left' } }]);
          done.bord = true;
        }
        if (pend.chap && !done.chap) {
          body.push(span(pend.chap.t, { fillColor: GRIS_CHAP, fontStyle: 'bold', fontSize: 8.5, textColor: 0 }, pend.chap.n));
          done.chap = true;
        }
        if (!done.notes) {
          pend.notes.forEach(function (n) { body.push(span(n.t, { fontStyle: 'italic', textColor: 0 }, pend.chap ? pend.chap.n : '')); });
          done.notes = true;
        }
        if (pend.sub && !done.sub) {
          body.push(span(pend.sub.t, { fillColor: GRIS_SUB, fontStyle: 'bold', textColor: 0 }, pend.sub.n));
          done.sub = true;
        }
        if (pend.zone && !done.zone) {
          body.push(span(pend.zone.t, { fontStyle: 'bold', textColor: ORANGE }, pend.sub ? pend.sub.n : ''));
          done.zone = true;
        }
        var price = r.p == null ? clean(r.pn || 'pas chiffré') : fmt(r.p);
        var tot = r.p == null ? '' : fmt(q * r.p);
        body.push([
          { content: clean(r.ch), styles: { textColor: ROUGE, halign: 'center' } },
          { content: clean(r.code), styles: { halign: 'center' } },
          clean(r.t),
          { content: clean(r.u), styles: { halign: 'center' } },
          { content: price, styles: { halign: 'right' } },
          { content: fmtQty(q), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: tot, styles: { halign: 'right' } }
        ]);
      }
    });
    if (!body.length) {
      body.push([{ content: 'Aucune ligne chiffrée.', colSpan: 7, styles: { halign: 'center', fontStyle: 'italic' } }]);
    }
    var sum = selectedTotal(quote, catalogue);
    body.push([
      { content: 'TOTAL :', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fontSize: 9.5 } },
      { content: fmt(sum.total) + ' €', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold', fontSize: 9.5 } }
    ]);

    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 4,
      head: [['Chap.', 'N° FS\n7010-2004', 'DESIGNATION', 'Unité', 'Prix remis', 'Qté', 'Total']],
      body: body, theme: 'grid', showHead: 'everyPage',
      margin: { left: 10, right: 10, top: TOP, bottom: BOTTOM },
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.1, lineColor: [120, 120, 120], lineWidth: 0.2, textColor: 0, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: GRIS_SUB, textColor: 0, fontStyle: 'bold', halign: 'center', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 13 }, 1: { cellWidth: 20 }, 2: { cellWidth: 84 },
        3: { cellWidth: 12 }, 4: { cellWidth: 22 }, 5: { cellWidth: 17 }, 6: { cellWidth: 22 }
      },
      rowPageBreak: 'avoid'
    });

    // Plans + signatures
    var imgs = (quote.imgs || []).filter(function (i) { return i && i.data; });
    var y;
    if (imgs.length) {
      doc.addPage();
      doc.setFillColor(GRIS_SUB[0], GRIS_SUB[1], GRIS_SUB[2]);
      doc.rect(10, TOP, W - 20, 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(BLEU[0], BLEU[1], BLEU[2]);
      doc.text('VUE FORAGE', W / 2, TOP + 4.3, { align: 'center' });
      y = TOP + 9;
      var SIGY = H - BOTTOM - 76;
      var avail = SIGY - 4 - y - 4 * (imgs.length - 1);
      var maxH = avail / imgs.length;
      imgs.forEach(function (im) {
        var w = W - 20, h = w * im.h / im.w;
        if (h > maxH) { h = maxH; w = h * im.w / im.h; }
        var x = (W - w) / 2;
        try { doc.addImage(im.data, 'JPEG', x, y, w, h); } catch (e) {}
        y += h + 4;
      });
      signatureBlock(doc, SIGY, quote.sig);
    } else {
      y = doc.lastAutoTable.finalY + 10;
      if (y + 76 > H - BOTTOM) { doc.addPage(); y = TOP + 6; }
      signatureBlock(doc, y, quote.sig);
    }

    if (root.FD_ANNEXE) root.FD_ANNEXE.ajouter(doc, quote, { top: TOP, bottom: BOTTOM, bleu: BLEU });
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      drawHeader(doc, assets);
      drawFooter(doc, p, n);
    }
    return doc;
  }

  var api = { buildPdf: buildPdf, selectedTotal: selectedTotal, fmt: fmt, fmtQty: fmtQty, fmtDate: fmtDate, clean: clean, drawFooter: drawFooter, sigImage: sigImage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FD_PDF = api;
})(typeof window !== 'undefined' ? window : globalThis);
