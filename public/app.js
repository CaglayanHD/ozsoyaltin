(function () {
  var REFRESH_MS = 15000;
  var nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var money = function (n) { return nf.format(n) + ' ₺'; };
  var $ = function (id) { return document.getElementById(id); };
  var board = $('board'), bar = $('bar'), btn = $('refresh'), prev = {}, trend = {}, busy = false;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function box(label, v, cls, old) {
    var b = el('div', 'pb ' + cls + (v == null ? ' na' : ''));
    b.appendChild(el('small', '', label)); b.appendChild(el('b', '', v == null ? '—' : money(v)));
    if (v != null && old != null && v !== old) b.classList.add(v > old ? 'u2' : 'd2');
    return b;
  }
  function setState(kind, text) { bar.className = 'bar ' + kind; $('state').textContent = text; }

  function showError() {
    board.textContent = '';
    var m = el('div', 'msg'); m.setAttribute('role', 'alert');
    m.appendChild(el('b', '', 'Fiyat bağlantısı geçici olarak çalışmıyor'));
    m.appendChild(el('span', '', 'Güncel fiyatlar şu anda alınamıyor. Eski fiyatlar gösterilmemektedir; güncel fiyat için lütfen mağazamızdan bilgi alınız.'));
    board.appendChild(m); $('time').textContent = '';
    window.renderTicker($('tickerWrap'), $('track'), []);
    setState('err', 'Bağlantı yok'); prev = {}; trend = {};
  }

  function render(d) {
    board.textContent = '';
    var next = {};
    d.products.forEach(function (p) {
      var o = prev[p.id] || {};
      if (p.sell != null && o.sell != null && p.sell !== o.sell) trend[p.id] = p.sell > o.sell ? 'u' : 'd';
      var c = el('article', 'pc'), h = el('div', 'pn');
      h.appendChild(el('span', '', p.name));
      if (trend[p.id]) h.appendChild(el('span', 'tr ' + trend[p.id], trend[p.id] === 'u' ? '▲' : '▼'));
      c.appendChild(h);
      var pr = el('div', 'pr');
      pr.appendChild(box('Alış', p.buy, 'b', o.buy)); pr.appendChild(box('Satış', p.sell, 's', o.sell));
      c.appendChild(pr); board.appendChild(c);
      next[p.id] = { buy: p.buy, sell: p.sell };
    });
    prev = next;
    window.renderTicker($('tickerWrap'), $('track'), d.rates);
    var t = new Date(d.fetchedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Istanbul' });
    $('time').textContent = ' · Son güncelleme: ' + t;
    if (d.source === 'hesaplama') setState('ok approx', 'Yaklaşık fiyat (ons × dolar hesabı)'); else setState('ok', d.source === 'altinapi' ? 'AltinAPI üzerinden canlı' : 'Harem üzerinden canlı');
  }

  function load() {
    if (busy) return; busy = true; btn.disabled = true;
    fetch('/api/prices', { cache: 'no-store' })
      .then(function (r) { return r.json().then(function (d) { return { r: r, d: d }; }); })
      .then(function (x) { if (x.r.ok && x.d.ok) render(x.d); else showError(); })
      .catch(showError)
      .then(function () { busy = false; btn.disabled = false; });
  }
  function icon() { $('theme').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'; }
  icon();
  $('theme').addEventListener('click', function () {
    var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; icon();
    try { localStorage.setItem('ozsoy_theme', t); } catch (e) {}
  });
  btn.addEventListener('click', load);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  setInterval(function () { if (!document.hidden) load(); }, REFRESH_MS);
  load();
})();
