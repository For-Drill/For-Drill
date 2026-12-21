/* Annexe « Photos du chantier » : 4 photos par page, légende facultative. Commun aux PDF GRDF et ENEDIS. */
(function (root) {
  'use strict';
  function clean(t) { return String(t == null ? '' : t).replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ''); }
  function ajouter(doc, quote, cfg) {
    var ph = (quote.photos || []).filter(function (p) { return p && p.data && p.w > 0 && p.h > 0; });
    if (!ph.length || quote.photosPdf === false) return 0;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    var TOP = cfg.top, BOTTOM = cfg.bottom, bleu = cfg.bleu || [31, 111, 190];
    var gap = 6, cw = (W - 20 - gap) / 2;
    var ref = [quote.affaire ? 'Affaire ' + quote.affaire : '', quote.lieu || '', quote.num || ''].filter(Boolean).join(' - ');
    var pages = 0;
    for (var i = 0; i < ph.length; i += 4) {
      doc.addPage(); pages++;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(bleu[0], bleu[1], bleu[2]);
      doc.text('ANNEXE - PHOTOS DU CHANTIER', W / 2, TOP + 4.5, { align: 'center' });
      if (ref) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(60, 60, 60); doc.text(clean(ref), W / 2, TOP + 9, { align: 'center' }); }
      var y0 = TOP + 14, ch = (H - BOTTOM - y0 - gap) / 2;
      for (var k = 0; k < 4 && i + k < ph.length; k++) {
        var im = ph[i + k], x = 10 + (k % 2) * (cw + gap), y = y0 + Math.floor(k / 2) * (ch + gap);
        var cap = im.leg ? 6 : 0, bh = ch - cap - 1;
        var w = cw, h = w * im.h / im.w; if (h > bh) { h = bh; w = h * im.w / im.h; }
        var xx = x + (cw - w) / 2;
        try { doc.addImage(im.data, 'JPEG', xx, y, w, h); } catch (e) {}
        doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.2); doc.rect(xx, y, w, h);
        if (im.leg) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(0, 0, 0); doc.text(clean(im.leg), x + cw / 2, y + h + 4.2, { align: 'center', maxWidth: cw }); }
      }
    }
    doc.setDrawColor(0);
    return pages;
  }
  root.FD_ANNEXE = { ajouter: ajouter };
})(typeof window !== 'undefined' ? window : globalThis);
