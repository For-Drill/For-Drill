/* PDF « Devis unitaire estimatif » pour les entreprises privées (jsPDF + autoTable).
   build(jsPDF, quote, catalogue, assets) renvoie le document jsPDF. Les totaux sont en € HT, TVA 20 %. */
(function (root) {
  'use strict';
  var P = root.FD_PDF;
  var BLEU = [0, 112, 192], GRIS = [217, 217, 217], GRIS2 = [190, 190, 190];
  var TVA = 0.2;
  function clean(s) { return P.clean(s); }
  function r2(n) { return Math.round(n * 100) / 100; }

  function calculer(quote, catalogue) {
    var chaps = [], c = null, ht = 0, n = 0;
    catalogue.forEach(function (r) {
      if (r.k === 'chap') { c = { t: r.t, rows: [], sous: 0 }; chaps.push(c); }
      else if (r.k === 'item' && c) {
        var q = Number(quote.qty && quote.qty[r.code]);
        if (!(q > 0) || r.p == null) return;
        var pu = quote.prix && quote.prix[r.code] != null ? Number(quote.prix[r.code]) : r.p;
        var m = r2(q * pu); c.rows.push({ r: r, q: q, pu: pu, m: m }); c.sous = r2(c.sous + m); ht = r2(ht + m); n++;
      }
    });
    var tva = r2(ht * TVA);
    return { chaps: chaps.filter(function (x) { return x.rows.length; }), ht: ht, tva: tva, ttc: r2(ht + tva), lines: n };
  }
  function plusJours(iso, j) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return '';
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + j));
    return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear();
  }

  function build(jsPDF, quote, catalogue, assets) {
    var doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    var TOP = 28, BOTTOM = 20, fmt = P.fmt, fmtQty = P.fmtQty;
    var S = calculer(quote, catalogue);

    /* Page 1 : titre, client, références */
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(0);
    doc.text(clean('Devis unitaire estimatif' + (quote.num ? ' n° ' + quote.num : '')), W / 2, TOP + 4, { align: 'center' });
    doc.setFontSize(10);
    doc.text(clean('À Monteux, le ' + P.fmtDate(quote.date)), W - 10, TOP + 12, { align: 'right' });
    var y = TOP + 20;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    var adr = doc.splitTextToSize(clean(quote.clAdr || ''), 80);
    if (adr.length) { doc.text(adr.slice(0, 6), W - 10 - 80, y); }
    var yRef = y;
    var ref = [];
    ref.push(['Affaire suivi par :', (quote.chargeCl || '')]);
    ref.push(['Dossier :', (quote.affaire || '')]);
    if (quote.lieu) ref.push(['Commune / lieu :', quote.lieu]);
    ref.forEach(function (l) {
      doc.setFont('helvetica', 'bold'); doc.text(clean(l[0]), 10, yRef);
      doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(clean(l[1]), 75)[0] || '', 44, yRef);
      yRef += 6;
    });
    y = Math.max(yRef, y + Math.min(adr.length, 6) * 4.4) + 4;
    var titre = quote.intitule || '';
    if (titre) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(BLEU[0], BLEU[1], BLEU[2]);
      var tl = doc.splitTextToSize(clean(titre), W - 20);
      doc.text(tl, 10, y); y += tl.length * 5 + 2;
    }
    doc.setTextColor(0);

    /* Tableau */
    var body = [];
    S.chaps.forEach(function (c) {
      body.push([{ content: clean(c.t), colSpan: 6, styles: { fillColor: GRIS2, fontStyle: 'bold', halign: 'left' } }]);
      c.rows.forEach(function (x) {
        body.push([
          { content: clean(x.r.num || x.r.code), styles: { halign: 'center' } },
          clean(x.r.t),
          { content: clean(x.r.u), styles: { halign: 'center' } },
          { content: fmtQty(x.q), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: fmt(x.pu), styles: { halign: 'right' } },
          { content: fmt(x.m), styles: { halign: 'right' } }
        ]);
      });
      body.push([{ content: 'Sous-total :', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: GRIS } }, { content: fmt(c.sous), styles: { halign: 'right', fontStyle: 'bold', fillColor: GRIS } }]);
    });
    if (!S.chaps.length) body.push([{ content: 'Aucune ligne chiffrée.', colSpan: 6, styles: { halign: 'center', fontStyle: 'italic' } }]);
    doc.autoTable({
      startY: y, head: [['N°', 'Intitulé', 'Unité', 'Qté', 'Coût unitaire', 'Montant en euros HT']], body: body, theme: 'grid', showHead: 'everyPage',
      margin: { left: 10, right: 10, top: TOP, bottom: BOTTOM },
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.2, lineColor: [120, 120, 120], lineWidth: 0.2, textColor: 0, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: GRIS, textColor: 0, fontStyle: 'bold', halign: 'center' },
      columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 88 }, 2: { cellWidth: 16 }, 3: { cellWidth: 16 }, 4: { cellWidth: 26 }, 5: { cellWidth: 32 } },
      rowPageBreak: 'avoid'
    });
    var tot = [
      [{ content: 'TOTAL H.T', styles: { fontStyle: 'bold', halign: 'right' } }, { content: fmt(S.ht) + ' €', styles: { fontStyle: 'bold', halign: 'right' } }],
      [{ content: 'TVA 20 %', styles: { halign: 'right' } }, { content: fmt(S.tva) + ' €', styles: { halign: 'right' } }],
      [{ content: 'TOTAL T.T.C', styles: { fontStyle: 'bold', halign: 'right', fillColor: GRIS } }, { content: fmt(S.ttc) + ' €', styles: { fontStyle: 'bold', halign: 'right', fillColor: GRIS } }]
    ];
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 4, body: tot, theme: 'grid', pageBreak: 'avoid',
      margin: { left: W - 10 - 80, right: 10, top: TOP, bottom: BOTTOM },
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.6, lineColor: [120, 120, 120], lineWidth: 0.2, textColor: 0 },
      columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 40 } }
    });

    /* Validité, acceptation et signature */
    y = doc.lastAutoTable.finalY + 8;
    if (y + 62 > H - BOTTOM) { doc.addPage(); y = TOP + 4; }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(0);
    doc.text(clean("Offre valable jusqu'au : " + plusJours(quote.date, 60)), 10, y);
    y += 6;
    var bw = 100, bh = 40, sig = quote.sig || {};
    doc.setDrawColor(0); doc.setLineWidth(0.3); doc.rect(10, y, bw, bh);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    doc.text('Acceptation devis estimatif - Signature et cachet', 10 + bw / 2, y + 5.5, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(clean('Nom : ' + (sig.client && sig.client.nom ? sig.client.nom : '')), 14, y + 13);
    doc.text('Date : ' + (sig.client && sig.client.date ? P.fmtDate(sig.client.date) : ''), 14, y + 19);
    doc.text('Signature :', 14, y + 25);
    P.sigImage(doc, sig.client, 36, y + 14, bw - 30, bh - 16);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    doc.text('Devis estimatif édité par :', 10 + bw + 8, y + 5.5);
    doc.setFont('helvetica', 'normal');
    var m = String(quote.charge || '').split(' '); if (m.length > 1) m.unshift(m.pop());
    doc.text(clean(m.join(' ') || 'Yoann VIDONI'), 10 + bw + 8, y + 11);
    if (sig.ent) P.sigImage(doc, sig.ent, 10 + bw + 8, y + 14, W - 10 - (10 + bw + 8), bh - 16);

    /* Vue du projet de forage */
    var imgs = (quote.imgs || []).filter(function (i) { return i && i.data; });
    if (imgs.length) {
      doc.addPage();
      doc.setFillColor(GRIS[0], GRIS[1], GRIS[2]); doc.rect(10, TOP, W - 20, 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(BLEU[0], BLEU[1], BLEU[2]);
      doc.text('VUE DU PROJET DE FORAGE', W / 2, TOP + 4.3, { align: 'center' });
      var yy = TOP + 9, maxH = (H - BOTTOM - yy - 4 * (imgs.length - 1)) / imgs.length;
      imgs.forEach(function (im) {
        var w = W - 20, h = w * im.h / im.w;
        if (h > maxH) { h = maxH; w = h * im.w / im.h; }
        try { doc.addImage(im.data, 'JPEG', (W - w) / 2, yy, w, h); } catch (e) {}
        yy += h + 4;
      });
    }

    /* Conditions de vente */
    var cond = root.CONDITIONS_PRIVE || [];
    if (cond.length) {
      doc.addPage();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(0);
      doc.text('CONDITIONS DE VENTE', W / 2, TOP + 4, { align: 'center' });
      var cy = TOP + 11;
      doc.setFontSize(8.2);
      cond.forEach(function (t) {
        var i = t.indexOf('/'), tete = clean(i > 0 ? t.slice(0, i + 1) : ''), corps = clean(i > 0 ? t.slice(i + 1) : t);
        var lines = doc.splitTextToSize(tete + ' ' + corps, W - 20);
        if (cy + lines.length * 3.1 > H - BOTTOM) { doc.addPage(); cy = TOP + 4; }
        doc.setFont('helvetica', 'normal');
        doc.text(lines, 10, cy); cy += lines.length * 3.1 + 1.6;
      });
    }

    if (root.FD_ANNEXE) root.FD_ANNEXE.ajouter(doc, quote, { top: TOP, bottom: BOTTOM, bleu: BLEU });
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      try { doc.addImage(assets.fordrill, 'JPEG', 10, 6, 36, 17); } catch (e) {}
      P.drawFooter(doc, p, n);
    }
    return doc;
  }
  root.FD_PDF_PRIVE = { build: build, calculer: calculer, plusJours: plusJours };
})(typeof window !== 'undefined' ? window : globalThis);
