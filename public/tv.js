(function () {
  var PER_PAGE = 9, PAGE_MS = 12000, REFRESH_MS = 10000;
  var nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var $ = function (id) { return document.getElementById(id); };
  var data = null, page = 0, prev = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function cell(v, cls, old) {
    var c = el('div', 'p ' + cls + (v == null ? ' na' : ''), v == null ? '—' : nf.format(v) + ' ₺');
    if (v != null && old != null && v !== old) c.classList.add(v > old ? 'u' : 'd');
    return c;
  }
  function draw() {
    var b = $('board'); b.textContent = '';
    if (!data) {
      var m = el('div', 'err'); m.appendChild(el('b', '', 'Fiyat bağlantısı geçici olarak çalışmıyor'));
      m.appendChild(el('span', '', 'Güncel fiyat için lütfen mağaza görevlisinden bilgi alınız.'));
      b.appendChild(m); window.renderTicker($('tickerWrap'), $('track'), []); $('state').textContent = 'Bağlantı yok'; $('page').textContent = ''; return;
    }
    var pages = Math.max(1, Math.ceil(data.products.length / PER_PAGE));
    if (page >= pages) page = 0;
    var next = {};
    data.products.forEach(function (p) { next[p.id] = p; });
    data.products.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).forEach(function (p) {
      var o = prev[p.id] || {}, r = el('div', 'row');
      r.appendChild(el('div', 'nm', p.name)); r.appendChild(cell(p.buy, 'b', o.buy)); r.appendChild(cell(p.sell, 's', o.sell));
      b.appendChild(r);
    });
    prev = next;
    window.renderTicker($('tickerWrap'), $('track'), data.rates);
    var t = new Date(data.fetchedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Istanbul' });
    var st = $('state'); st.textContent = (data.source === 'hesaplama' ? 'Yaklaşık fiyat (ons × dolar hesabı)' : data.source === 'altinapi' ? 'AltinAPI üzerinden canlı fiyat' : 'Harem üzerinden canlı fiyat') + ' · Son güncelleme ' + t;
    st.className = data.source === 'hesaplama' ? 'approx' : '';
    $('page').textContent = pages > 1 ? (page + 1) + ' / ' + pages : '';
  }
  function clock() {
    var n = new Date();
    $('clock').textContent = n.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
    $('date').textContent = n.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
  }
  function load() {
    fetch('/api/prices', { cache: 'no-store' })
      .then(function (r) { return r.json().then(function (d) { return r.ok && d.ok ? d : null; }); })
      .catch(function () { return null; })
      .then(function (d) { data = d; draw(); });
  }
  setInterval(load, REFRESH_MS);
  setInterval(function () { page++; draw(); }, PAGE_MS);
  setInterval(clock, 1000);
  setTimeout(function () { location.reload(); }, 6 * 3600e3); // uzun süreli açık ekran için tazeleme
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {});
  clock(); load();
})();
