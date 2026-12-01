(function () {
  var $ = function (id) { return document.getElementById(id); };
  var nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var token = sessionStorage.getItem('ozsoy_token'); // yalnızca oturum anahtarı; ayarlar sunucuda saklanır
  var products = [], raw = null, defaults = [];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function say(id, text, ok) { var n = $(id); n.textContent = text || ''; n.className = 'flash ' + (ok ? 's' : 'e'); }
  function api(method, path, body) {
    return fetch(path, { method: method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (token || '') }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (d) { if (r.status === 401 && token) logout(); if (!r.ok) throw new Error(d.error || 'İşlem başarısız.'); return d; }); });
  }
  function logout() { token = null; sessionStorage.removeItem('ozsoy_token'); $('panel').hidden = true; $('login').hidden = false; }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; }

  function preview(p) {
    var r = raw && raw[p.sourceKey];
    if (!r) return 'Kaynak fiyatı alınamıyor — önizleme yok.';
    return 'Kaynak: ' + nf.format(r.alis) + ' / ' + nf.format(r.satis) + '  →  Müşteri: ' + nf.format(r.alis - p.buyDeduct) + ' / ' + nf.format(r.satis + p.sellAdd);
  }
  function field(label, input) { var d = el('div'); d.appendChild(el('label', '', label)); d.appendChild(input); return d; }

  function draw() {
    var list = $('list'); list.textContent = '';
    var keys = raw ? Object.keys(raw).sort() : [];
    products.forEach(function (p, i) {
      var row = el('div', 'prod'), pv = el('div', 'pv');
      var name = el('input'); name.value = p.name; name.maxLength = 60;
      name.oninput = function () { p.name = name.value; };
      var src;
      var opts = keys.slice(); if (opts.indexOf(p.sourceKey) < 0) opts.unshift(p.sourceKey);
      src = el('select'); opts.forEach(function (k) { var o = el('option', '', k); o.value = k; src.appendChild(o); }); src.value = p.sourceKey;
      var buy = el('input'); buy.type = 'number'; buy.min = 0; buy.step = '0.01'; buy.value = p.buyDeduct;
      var sell = el('input'); sell.type = 'number'; sell.min = 0; sell.step = '0.01'; sell.value = p.sellAdd;
      var upd = function () { pv.textContent = ''; pv.appendChild(el('b', '', p.name + ': ')); pv.appendChild(document.createTextNode(preview(p))); };
      src.onchange = function () { p.sourceKey = src.value; upd(); };
      buy.oninput = function () { p.buyDeduct = num(buy.value); upd(); };
      sell.oninput = function () { p.sellAdd = num(sell.value); upd(); };
      var vis = el('input'); vis.type = 'checkbox'; vis.checked = p.visible; vis.id = 'v' + i;
      vis.onchange = function () { p.visible = vis.checked; };
      var acts = el('div', 'acts'), vl = el('label', '', 'Müşteri ekranında göster'); vl.htmlFor = vis.id; vl.style.margin = '0';
      acts.appendChild(vis); acts.appendChild(vl);
      [['↑', -1], ['↓', 1]].forEach(function (m) {
        var b = el('button', 'btn ghost', m[0]); b.type = 'button'; b.setAttribute('aria-label', m[1] < 0 ? 'Yukarı taşı' : 'Aşağı taşı');
        b.onclick = function () { var j = i + m[1]; if (j < 0 || j >= products.length) return; var t = products[i]; products[i] = products[j]; products[j] = t; draw(); };
        acts.appendChild(b);
      });
      var del = el('button', 'btn danger', 'Sil'); del.type = 'button';
      del.onclick = function () { if (confirm('"' + p.name + '" silinsin mi?')) { products.splice(i, 1); draw(); } };
      acts.appendChild(del);
      row.appendChild(field('Ürün adı', name)); row.appendChild(field('Fiyat kaynağı', src));
      row.appendChild(field('Alıştan düş (₺)', buy)); row.appendChild(field('Satışa ekle (₺)', sell));
      row.appendChild(acts); row.appendChild(pv); upd(); list.appendChild(row);
    });
  }

  function load() {
    say('smsg', '');
    return api('GET', '/api/admin/config').then(function (d) {
      products = d.config.products; raw = d.raw; defaults = d.defaults || []; $('fb').checked = d.config.fallback !== false;
      var rs = $('rawState');
      rs.className = 'flash ' + (d.source === 'hasfiyat' || d.source === 'harem' ? 's' : 'e');
      rs.textContent = d.source === 'hasfiyat' ? 'Hasfiyat API bağlantısı çalışıyor. Kaynak: Harem.' : d.source === 'harem' ? (d.hasfiyatError ? 'Hasfiyat kullanılamadı (' + d.hasfiyatError + ')' : 'Hasfiyat API anahtarı tanımlı değil') + '; Harem Altın bağlantısı çalışıyor.' : d.source === 'hesaplama' ? 'Canlı kaynaklar alınamadı. Hasfiyat: ' + (d.hasfiyatError || '—') + ' | Harem: ' + (d.haremError || '—') + '. Şu an ons × dolar hesabı kullanılıyor; fiyatlar yaklaşıktır.' : 'Fiyat alınamadı: ' + d.rawError;
      $('login').hidden = true; $('panel').hidden = false; draw();
    }).catch(function (e) { say('lmsg', e.message); });
  }

  $('go').onclick = function () {
    say('lmsg', '');
    api('POST', '/api/admin/login', { password: $('pw').value }).then(function (d) {
      token = d.token; sessionStorage.setItem('ozsoy_token', token); $('pw').value = ''; load();
    }).catch(function (e) { say('lmsg', e.message); });
  };
  $('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('go').click(); });
  $('add').onclick = function () { products.push({ id: '', name: 'Yeni ürün', sourceKey: raw && raw.ALTIN ? 'ALTIN' : 'ALTIN', buyDeduct: 0, sellAdd: 0, visible: true }); draw(); };
  $('save').onclick = function () {
    say('smsg', 'Kaydediliyor…', true);
    api('PUT', '/api/admin/config', { products: products, fallback: $('fb').checked }).then(function (d) {
      products = d.config.products; draw(); say('smsg', 'Kaydedildi.', true);
    }).catch(function (e) { say('smsg', e.message); });
  };
  $('defs').onclick = function () { if (defaults.length && confirm('Mevcut liste silinip eski/yeni tüm ürünleri içeren varsayılan liste yüklensin mi? (Makaslar sıfırlanır. Kaydet demeden kalıcı olmaz.)')) { products = JSON.parse(JSON.stringify(defaults)); draw(); say('smsg', 'Varsayılan liste yüklendi. Makasları girip Kaydet\'e basın.', true); } };
  $('reload').onclick = load;
  $('out').onclick = logout;
  if (token) load();
})();
