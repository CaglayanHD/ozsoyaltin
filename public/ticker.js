/* Kayan kur şeridi: hem müşteri sayfası hem TV kullanır */
window.renderTicker = function (wrap, track, rates) {
  if (!rates || !rates.length) { wrap.hidden = true; return; }
  wrap.hidden = false;
  var nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  var key = rates.map(function (r) { return r.code; }).join();
  if (track.dataset.key !== key) {
    track.textContent = ''; track.dataset.key = key;
    for (var n = 0; n < 4; n++) rates.forEach(function (r) {
      var i = document.createElement('div'); i.className = 'tk'; i.dataset.c = r.code;
      i.innerHTML = '<b></b><span>Alış</span><em class="bv"></em><span>Satış</span><em class="sv"></em><i class="t"></i>';
      i.firstChild.textContent = r.label; track.appendChild(i);
    });
    track.style.setProperty('--dur', Math.max(25, rates.length * 12) + 's');
  }
  rates.forEach(function (r) {
    track.querySelectorAll('[data-c="' + r.code + '"]').forEach(function (i) {
      i.querySelector('.bv').textContent = nf.format(r.buy);
      i.querySelector('.sv').textContent = nf.format(r.sell);
      var old = i.dataset.s ? parseFloat(i.dataset.s) : null, t = i.querySelector('.t');
      if (old != null && r.sell !== old) { t.textContent = r.sell > old ? '▲' : '▼'; t.className = 't ' + (r.sell > old ? 'u' : 'd'); }
      i.dataset.s = r.sell;
    });
  });
};
