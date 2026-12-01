(function () {
  var REFRESH_MS = 15000;
  var nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var money = function (n) { return nf.format(n) + ' ₺'; };
  var $ = function (id) { return document.getElementById(id); };
  var board = $('board'), bar = $('bar'), btn = $('refresh'), prev = {}, busy = false;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function priceCell(label, value, cls, old) {
    var c = el('div', 'price ' + cls + (value == null ? ' na' : ''));
    c.appendChild(el('small', '', label));
    c.appendChild(document.createTextNode(value == null ? '—' : money(value)));
    if (value != null && old != null && value !== old) c.classList.add(value > old ? 'up' : 'down');
    return c;
  }
  function setState(kind, text) { bar.className = 'bar ' + kind; $('state').textContent = text; }

  function showError() {
    board.textContent = '';
    var m = el('div', 'msg'); m.setAttribute('role', 'alert');
    m.appendChild(el('b', '', 'Fiyat bağlantısı geçici olarak çalışmıyor'));
    m.appendChild(el('span', '', 'Güncel fiyatlar şu anda alınamıyor. Eski fiyatlar gösterilmemektedir; güncel fiyat için lütfen mağazamızdan bilgi alınız.'));
    board.appendChild(m);
    $('time').textContent = '';
    setState('err', 'Bağlantı yok');
    prev = {};
  }

  function render(d) {
    board.textContent = '';
    var head = el('div', 'head');
    ['Ürün', 'Alış', 'Satış'].forEach(function (t) { head.appendChild(el('span', '', t)); });
    board.appendChild(head);
    var next = {};
    d.products.forEach(function (p) {
      var o = prev[p.id] || {};
      var row = el('div', 'row');
      row.appendChild(el('div', 'nm', p.name));
      row.appendChild(priceCell('Alış', p.buy, 'buy', o.buy));
      row.appendChild(priceCell('Satış', p.sell, 'sell', o.sell));
      board.appendChild(row);
      next[p.id] = { buy: p.buy, sell: p.sell };
    });
    prev = next;
    var t = new Date(d.fetchedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Istanbul' });
    $('time').textContent = 'Son güncelleme: ' + t;
    if (d.source === 'hesaplama') setState('ok approx', 'Yaklaşık fiyat (ons × dolar hesabı)'); else setState('ok', 'Canlı');
  }

  function load() {
    if (busy) return; busy = true; btn.disabled = true;
    fetch('/api/prices', { cache: 'no-store' })
      .then(function (r) { return r.json().then(function (d) { return { r: r, d: d }; }); })
      .then(function (x) { if (x.r.ok && x.d.ok) render(x.d); else showError(); })
      .catch(showError)
      .then(function () { busy = false; btn.disabled = false; });
  }
  btn.addEventListener('click', load);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  setInterval(function () { if (!document.hidden) load(); }, REFRESH_MS);
  load();
})();
