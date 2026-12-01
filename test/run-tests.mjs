// Yerel testler: sahte (mock) Harem sunucusu + bellek içi depo. Gerçek Harem'e BAĞLANMAZ.
import http from 'node:http';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.__OZSOY_STORE__ = {
  get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
  setJSON: async (k, v) => void store.set(k, JSON.stringify(v)),
};
let mode = 'ok', onsMode = 'bad';
const mock = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c));
  req.on('end', () => {
    if (req.url === '/ons') { if (onsMode === 'bad') { res.statusCode = 500; return res.end('x'); } res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ symbol: 'XAU', price: 2000, updatedAt: 'test' })); }
    if (req.url === '/tcmb') { res.setHeader('content-type', 'text/xml'); return res.end('<Tarih_Date><Currency CrossOrder="0" Kod="USD"><Isim>ABD DOLARI</Isim><ForexBuying>39.9000</ForexBuying><ForexSelling>40.0000</ForexSelling></Currency><Currency Kod="EUR"><ForexBuying>43.0</ForexBuying><ForexSelling>43.5</ForexSelling></Currency><Currency Kod="GBP"><ForexBuying>50.1</ForexBuying><ForexSelling>50.6</ForexSelling></Currency></Tarih_Date>'); }
    if (mode === 'down') { res.statusCode = 500; return res.end('x'); }
    if (mode === 'junk') return res.end('<html>');
    res.setHeader('content-type', 'application/json');
    // Test verisi (gerçek fiyat değildir); biçim, Harem'in bilinen yanıt yapısını izler
    res.end(JSON.stringify({ meta: { time: 1 }, data: {
      ALTIN: { alis: '5700.00', satis: '5750.00' }, USDTRY: { alis: '41.50', satis: '41.60' }, KULCEALTIN: { alis: '5690', satis: '5760' },
      AYAR22: { alis: '5200', satis: '5400' }, CEYREK_YENI: { alis: 9300, satis: 9600 },
    } }));
  });
});
await new Promise((r) => mock.listen(0, r));
process.env.HAREM_ENDPOINT = `http://127.0.0.1:${mock.address().port}/dashboard/ajax/doviz`;
process.env.ONS_ENDPOINT = `http://127.0.0.1:${mock.address().port}/ons`;
process.env.TCMB_ENDPOINT = `http://127.0.0.1:${mock.address().port}/tcmb`;
process.env.ADMIN_PASSWORD = 'test-sifre-123';
process.env.SESSION_SECRET = 'x'.repeat(40);

const L = await import('../netlify/functions/_lib.mjs');
const prices = (await import('../netlify/functions/prices.mjs')).default;
const login = (await import('../netlify/functions/admin-login.mjs')).default;
const admin = (await import('../netlify/functions/admin-config.mjs')).default;
const R = (url, method = 'GET', body, token) => new Request('http://x' + url, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) } });
let n = 0; const ok = (name) => console.log('✓', name, ++n);

// 1) Makas hesabı: 5700/5750, -30/+50 => 5670/5800
assert.deepEqual(L.priceOf({ sourceKey: 'ALTIN', buyDeduct: 30, sellAdd: 50 }, { ALTIN: { alis: 5700, satis: 5750 } }), { buy: 5670, sell: 5800 }); ok('makas hesabı (5670 / 5800)');
assert.equal(L.hasfiyatKey('Gram Altın'), 'KULCEALTIN'); assert.equal(L.hasfiyatKey('Has Altın'), 'ALTIN'); assert.equal(L.hasfiyatKey('Yeni Çeyrek Altın'), 'CEYREK_YENI'); assert.equal(L.hasfiyatKey('Eski Yarım Altın'), 'YARIM_ESKI'); ok('Hasfiyat ürün adları eşleştirmesi');
assert.equal(L.parseNum('1.234,56'), 1234.56); assert.equal(L.parseNum('5700.5'), 5700.5);
assert.equal(L.parseNum('9.865'), 9865); assert.equal(L.parseNum('10.024'), 10024);
assert.equal(L.parseNum('118.750,000'), 118750); assert.equal(L.parseNum('6.052,31'), 6052.31);
assert.equal(L.parseNum('0,3145'), 0.3145); ok('Türkçe Hasfiyat sayı biçimi ve binlik ayırıcı');
assert.equal(L.hasfiyatKey('YENİ TAM'), 'TEK_YENI'); assert.equal(L.hasfiyatKey('ESKİ TAM'), 'TEK_ESKI');
assert.equal(L.hasfiyatKey('YENİ ATA5'), 'ATA5_YENI'); assert.equal(L.hasfiyatKey('ESKİ ATA5'), 'ATA5_ESKI');
assert.equal(L.hasfiyatKey('YENİ GREMSE'), 'GREMESE_YENI'); assert.equal(L.hasfiyatKey('ESKİ GREMSE'), 'GREMESE_ESKI');
ok('Hasfiyat TAM / ATA5 / GREMSE ürün eşleştirmesi');

process.env.HASFIYAT_API_KEY = 'test-hasfiyat-key';
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.match(String(url), /api\.hasfiyat\.com\/api\/prices\?source=harem/);
  assert.equal(options.headers.Authorization, 'Bearer test-hasfiyat-key');
  return new Response(JSON.stringify({ data: [
    { title: 'YENİ ÇEYREK', buy: '9.865', sell: '10.024' },
    { title: 'ESKİ ÇEYREK', buy: '9.835', sell: '9.994' },
    { title: 'YENİ TAM', buy: '39.340', sell: '39.793' },
    { title: 'ESKİ TAM', buy: '39.037', sell: '39.733' },
    { title: 'YENİ ATA5', buy: '201.542', sell: '203.774' },
    { title: 'ESKİ ATA5', buy: '200.936', sell: '202.863' },
    { title: 'YENİ GREMSE', buy: '98.048', sell: '99.332' },
    { title: 'ESKİ GREMSE', buy: '97.442', sell: '98.421' },
    { title: 'HAS ALTIN', buy: '6.052,31', sell: '6.072,26' }
  ] }), { status: 200, headers: { 'content-type': 'application/json' } });
};
const hf = await L.fetchHasfiyat({ force: true });
assert.deepEqual(hf.data.CEYREK_YENI, { alis: 9865, satis: 10024 });
assert.deepEqual(hf.data.CEYREK_ESKI, { alis: 9835, satis: 9994 });
assert.deepEqual(hf.data.TEK_YENI, { alis: 39340, satis: 39793 });
assert.deepEqual(hf.data.TEK_ESKI, { alis: 39037, satis: 39733 });
assert.deepEqual(hf.data.ATA5_YENI, { alis: 201542, satis: 203774 });
assert.deepEqual(hf.data.ATA5_ESKI, { alis: 200936, satis: 202863 });
assert.deepEqual(hf.data.GREMESE_YENI, { alis: 98048, satis: 99332 });
assert.deepEqual(hf.data.GREMESE_ESKI, { alis: 97442, satis: 98421 });
assert.deepEqual(hf.data.ALTIN, { alis: 6052.31, satis: 6072.26 });
globalThis.fetch = originalFetch;
delete process.env.HASFIYAT_API_KEY;
ok('Hasfiyat API yanıtı doğru fiyatlara çevrildi');
assert.equal(new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(5670), '5.670,00'); ok('TL biçimi 5.670,00');

// 2) Fiyat alma (mock Harem)
let r = await prices(R('/api/prices')), d = await r.json();
assert.equal(r.status, 200); assert.equal(d.ok, true); assert.equal(d.products.length, 17);
assert.equal(d.products.find((p) => p.name === '24 Ayar Has Altın').sell, 5750); ok('fiyatlar mock Harem üzerinden alındı');
assert.equal(d.products.find((p) => p.name === 'Eski Ata Altın').buy, null); ok('kaynakta olmayan ürün boş gösterilir (uydurma yok)');

const rt = Object.fromEntries(d.rates.map((x) => [x.code, x]));
assert.equal(rt.USD.sell, 41.6); assert.equal(rt.EUR.sell, 43.5); assert.equal(rt.GBP.buy, 50.1); ok('kur şeridi: USD Harem\'den, EUR/GBP TCMB\'den');
// 3) Giriş
assert.equal((await login(R('/l', 'POST', { password: 'yanlis' }))).status, 401); ok('yanlış şifre reddedildi');
r = await login(R('/l', 'POST', { password: 'test-sifre-123' })); const { token } = await r.json(); assert.ok(token); ok('doğru şifre ile giriş');
assert.equal((await admin(R('/c'))).status, 401);
assert.equal((await admin(R('/c', 'GET', null, token + 'x'))).status, 401); ok('token olmadan/bozuk tokenla erişim engellendi');

// 4) Makas kaydet + kalıcılık
r = await admin(R('/c', 'GET', null, token)); let cfg = (await r.json()).config;
cfg.products[1].buyDeduct = 30; cfg.products[1].sellAdd = 50; cfg.products[0].visible = false;
cfg.products.push({ id: '', name: 'Test Ürün', sourceKey: 'CEYREK_YENI', buyDeduct: 100, sellAdd: 150, visible: true });
r = await admin(R('/c', 'PUT', { products: cfg.products }, token)); assert.equal(r.status, 200); ok('ayarlar kaydedildi');
d = await (await prices(R('/api/prices'))).json();
const has = d.products.find((p) => p.name === '24 Ayar Has Altın');
assert.deepEqual([has.buy, has.sell], [5670, 5800]); ok('müşteri 5670 / 5800 görüyor');
assert.equal(d.products.some((p) => p.name === 'Gram Altın'), false); ok('gizlenen ürün müşteri ekranında yok');
const t = d.products.find((p) => p.name === 'Test Ürün'); assert.deepEqual([t.buy, t.sell], [9200, 9750]); ok('eklenen ürün çalışıyor');
assert.equal((await admin(R('/c', 'PUT', { products: [{ name: 'x', sourceKey: 'ALTIN', buyDeduct: -5, sellAdd: 0 }] }, token))).status, 400); ok('geçersiz makas reddedildi');
assert.equal((await admin(R('/c', 'PUT', { products: [{ name: '', sourceKey: 'ALTIN', buyDeduct: 0, sellAdd: 0 }] }, token))).status, 400); ok('boş ürün adı reddedildi');

// 5) Harem erişilemezse: eski fiyat gösterilmemeli
mode = 'down'; await new Promise((r) => setTimeout(r, 5100));
r = await prices(R('/api/prices')); d = await r.json();
assert.equal(r.status, 503); assert.equal(d.ok, false); assert.equal(d.products, undefined); ok('Harem 500 → fiyat yok, hata mesajı');
mode = 'junk'; await new Promise((r) => setTimeout(r, 5100));
assert.equal((await prices(R('/api/prices'))).status, 503); ok('bozuk yanıt → hata, sahte fiyat yok');

// 5b) Yedek: Harem kapalı + ons x dolar çalışıyor
mode = 'down'; onsMode = 'ok'; await new Promise((r) => setTimeout(r, 5100));
r = await prices(R('/api/prices')); d = await r.json();
assert.equal(r.status, 200); assert.equal(d.source, 'hesaplama'); assert.equal(d.rates.find((x) => x.code === 'USD').sell, 40); assert.ok(d.rates.find((x) => x.code === 'ONS'));
const mid = (2000 * 40) / 31.1035, h2 = d.products.find((p) => p.name === '24 Ayar Has Altın');
assert.deepEqual([h2.buy, h2.sell], [L.round2(mid - 30), L.round2(mid + 50)]); ok('yedek: ons x dolar hesabı + makas doğru, source=hesaplama');
const q = d.products.find((p) => p.name === 'Test Ürün'); assert.deepEqual([q.buy, q.sell], [L.round2(mid * 1.75 * 0.916 - 100), L.round2(mid * 1.75 * 0.916 + 150)]); ok('yedek: çeyrek katsayısı (1,75 g × 0,916)');
r = await admin(R('/c', 'GET', null, token)); const a = await r.json(); assert.equal(a.source, 'hesaplama'); ok('panel yedek kullanıldığını bildiriyor');
r = await admin(R('/c', 'PUT', { products: a.config.products, fallback: false }, token)); assert.equal((await r.json()).config.fallback, false);
r = await prices(R('/api/prices')); assert.equal(r.status, 503); ok('yedek kapalıyken Harem yoksa fiyat gösterilmez');
await admin(R('/c', 'PUT', { products: a.config.products, fallback: true }, token));

// 6) Kaba kuvvet kilidi
for (let i = 0; i < 5; i++) await login(R('/l', 'POST', { password: 'yanlis' }));
assert.equal((await login(R('/l', 'POST', { password: 'test-sifre-123' }))).status, 429); ok('5 hatalı denemeden sonra kilit');

mock.close(); console.log(`\nTüm testler geçti (${n}).`);
