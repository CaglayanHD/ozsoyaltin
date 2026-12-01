import { createHmac, createHash, timingSafeEqual, randomUUID } from 'node:crypto';

export const DEFAULT_ENDPOINT = 'https://www.haremaltin.com/dashboard/ajax/doviz';
export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v !== 'string') return NaN;
  let s = v.replace(/[\s\u00a0]/g, '');
  if (!s) return NaN;
  // Hasfiyat Türkçe biçim kullanır: 9.865 = 9865, 6.052,31 = 6052.31.
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) {
    // Nokta(lar) yalnızca üçlü gruplar ayırıyorsa binlik ayırıcıdır.
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* ---------- Hasfiyat API ---------- */
let hasfiyatCache = null;
const normalizeTitle = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
export function hasfiyatKey(title) {
  const t = normalizeTitle(title);
  const old = /(^| )(eski|eski tarihli)( |$)/.test(t);
  // Önce daha özel ürün adları eşleştirilir; ATA5, ATA eşleşmesine düşmemelidir.
  if (t.includes('ata5') || t.includes('ata 5') || t.includes('ata bes') || t.includes('5 li ata') || t.includes('besli ata')) return old ? 'ATA5_ESKI' : 'ATA5_YENI';
  if (t.includes('gremse') || t.includes('gramse')) return old ? 'GREMESE_ESKI' : 'GREMESE_YENI';
  if (t.includes('cumhuriyet')) return 'ATA_ESKI';
  if (t === 'yeni tam' || t === 'eski tam' || t.includes('tam altin') || t.includes('tek altin') || t === 'tam' || t === 'tek') return old ? 'TEK_ESKI' : 'TEK_YENI';
  if (t.includes('ata')) return old ? 'ATA_ESKI' : 'ATA_YENI';
  if (t.includes('ceyrek')) return old ? 'CEYREK_ESKI' : 'CEYREK_YENI';
  if (t.includes('yarim')) return old ? 'YARIM_ESKI' : 'YARIM_YENI';
  if (t.includes('14 ayar')) return 'AYAR14';
  if (t.includes('22 ayar')) return 'AYAR22';
  if (t.includes('has altin') || t.includes('24 ayar')) return 'ALTIN';
  if (t.includes('gram altin') || t.includes('kulce')) return 'KULCEALTIN';
  // Tanınmayan kalemleri de yönetici panelindeki kaynak listesinde seçilebilir tut.
  const slug = t.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
  return slug ? 'HF_' + slug : null;
}
export async function fetchHasfiyat({ force = false } = {}) {
  if (!process.env.HASFIYAT_API_KEY) throw new Error('Hasfiyat API anahtarı tanımlanmamış');
  if (!force && hasfiyatCache && Date.now() - hasfiyatCache.at < 5000) return hasfiyatCache.val;
  let res;
  try {
    res = await fetch('https://api.hasfiyat.com/api/prices?source=harem', {
      headers: { Authorization: `Bearer ${process.env.HASFIYAT_API_KEY}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
  } catch { throw new Error('Hasfiyat sunucusuna ulaşılamadı'); }
  if (!res.ok) throw new Error('Hasfiyat HTTP ' + res.status + ' döndürdü');
  const j = await res.json().catch(() => null);
  if (!j || j.error) throw new Error((j && j.error) || 'Hasfiyat yanıtı okunamadı');
  if (!Array.isArray(j.data)) throw new Error('Hasfiyat yanıtında data listesi bulunamadı');
  const data = {};
  for (const item of j.data) {
    const key = hasfiyatKey(item && item.title);
    const alis = parseNum(item && item.buy), satis = parseNum(item && item.sell);
    if (key && alis > 0 && satis > 0) data[key] = { alis, satis };
  }
  if (!Object.keys(data).length) throw new Error('Hasfiyat verisinde kullanılabilir alış/satış fiyatı bulunamadı');
  const val = { data, sourceTime: j.updatedAt || j.timestamp || null };
  hasfiyatCache = { at: Date.now(), val };
  return val;
}

/* ---------- Harem Altın ---------- */
let cache = null;
export async function fetchHarem({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < 5000) return cache.val;
  const url = process.env.HAREM_ENDPOINT || DEFAULT_ENDPOINT;
  const origin = new URL(url).origin;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; OzsoyKuyumculuk/1.0)',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Origin: origin,
        Referer: origin + '/canli-piyasalar/',
      },
      body: 'dil_kodu=tr',
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    throw new Error('Harem Altın sunucusuna ulaşılamadı');
  }
  if (!res.ok) throw new Error('Harem Altın HTTP ' + res.status + ' döndürdü');
  let j;
  try { j = await res.json(); } catch { throw new Error('Harem Altın yanıtı okunamadı'); }
  const src = j && j.data;
  if (!src || typeof src !== 'object') throw new Error('Harem Altın yanıt biçimi beklenenden farklı');
  const data = {};
  for (const [k, v] of Object.entries(src)) {
    const alis = parseNum(v && v.alis), satis = parseNum(v && v.satis);
    if (alis > 0 && satis > 0) data[k] = { alis, satis };
  }
  if (!data.ALTIN) throw new Error('Harem Altın yanıtında has altın fiyatı bulunamadı');
  const val = { data, sourceTime: (j.meta && j.meta.time) || null };
  cache = { at: Date.now(), val };
  return val;
}

/* ---------- Ayarlar (Netlify Blobs) ---------- */
export const DEFAULT_PRODUCTS = [
  ['Gram Altın', 'KULCEALTIN'], ['24 Ayar Has Altın', 'ALTIN'], ['22 Ayar Bilezik', 'AYAR22'], ['22 Ayar Hurda', 'AYAR22'],
  ['14 Ayar Altın', 'AYAR14'], ['Yeni Çeyrek Altın', 'CEYREK_YENI'], ['Eski Çeyrek Altın', 'CEYREK_ESKI'],
  ['Yeni Yarım Altın', 'YARIM_YENI'], ['Eski Yarım Altın', 'YARIM_ESKI'], ['Yeni Tam Altın', 'TEK_YENI'], ['Eski Tam Altın', 'TEK_ESKI'],
  ['Yeni Ata Altın', 'ATA_YENI'], ['Eski Ata Altın', 'ATA_ESKI'], ["Yeni Ata 5'li Altın", 'ATA5_YENI'], ["Eski Ata 5'li Altın", 'ATA5_ESKI'],
  ['Yeni Gremse Altın', 'GREMESE_YENI'], ['Eski Gremse Altın', 'GREMESE_ESKI'],
].map(([name, sourceKey], i) => ({ id: 'p' + (i + 1), name, sourceKey, buyDeduct: 0, sellAdd: 0, visible: true }));

async function store() {
  if (globalThis.__OZSOY_STORE__) return globalThis.__OZSOY_STORE__;
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name: 'ozsoy', consistency: 'strong' });
}
export async function loadConfig() {
  const c = await (await store()).get('config', { type: 'json' });
  return c && Array.isArray(c.products) ? { fallback: true, ...c } : { products: DEFAULT_PRODUCTS, fallback: true, updatedAt: null };
}
export async function saveConfig(products, fallback = true) {
  const cfg = { products, fallback: fallback !== false, updatedAt: new Date().toISOString() };
  await (await store()).setJSON('config', cfg);
  return cfg;
}
export function validateProducts(list) {
  if (!Array.isArray(list) || list.length > 100) return { error: 'Ürün listesi geçersiz (en fazla 100 ürün).' };
  const ids = new Set(), out = [];
  for (const p of list) {
    const name = typeof p?.name === 'string' ? p.name.trim() : '';
    if (!name || name.length > 60) return { error: 'Ürün adı 1-60 karakter olmalı.' };
    if (typeof p.sourceKey !== 'string' || !/^[A-Z0-9_]{1,40}$/.test(p.sourceKey)) return { error: `"${name}" için fiyat kaynağı geçersiz.` };
    const buyDeduct = parseNum(p.buyDeduct), sellAdd = parseNum(p.sellAdd);
    if (!(buyDeduct >= 0 && buyDeduct <= 1e7) || !(sellAdd >= 0 && sellAdd <= 1e7)) return { error: `"${name}" için makas tutarı 0 veya daha büyük bir sayı olmalı.` };
    let id = typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) ? p.id : randomUUID().slice(0, 8);
    while (ids.has(id)) id = randomUUID().slice(0, 8);
    ids.add(id);
    out.push({ id, name, sourceKey: p.sourceKey, buyDeduct: round2(buyDeduct), sellAdd: round2(sellAdd), visible: p.visible !== false });
  }
  return { products: out };
}
export function priceOf(p, raw) {
  const r = raw[p.sourceKey];
  if (!r) return { buy: null, sell: null };
  const buy = round2(r.alis - p.buyDeduct), sell = round2(r.satis + p.sellAdd);
  return { buy: buy > 0 ? buy : null, sell };
}

/* ---------- Yönetici oturumu ---------- */
const b64 = (b) => Buffer.from(b).toString('base64url');
const secret = () => process.env.SESSION_SECRET;
export const authConfigured = () => !!process.env.ADMIN_PASSWORD && (secret() || '').length >= 16;
export function signToken(ttlMs = 12 * 3600e3) {
  const body = b64(JSON.stringify({ exp: Date.now() + ttlMs }));
  return body + '.' + createHmac('sha256', secret()).update(body).digest('base64url');
}
export function verifyRequest(req) {
  if (!authConfigured()) return false;
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const [body, sig] = t.split('.');
  if (!body || !sig) return false;
  const good = createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(good);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}
export function passwordMatches(input) {
  const h = (s) => createHash('sha256').update(String(s)).digest();
  return timingSafeEqual(h(input), h(process.env.ADMIN_PASSWORD));
}
const ipKey = (req) => 'att-' + createHash('sha256').update(req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'x').digest('hex').slice(0, 24);
export async function isLocked(req) {
  const a = await (await store()).get(ipKey(req), { type: 'json' });
  return !!a && a.count >= 5 && Date.now() - a.first < 15 * 60e3;
}
export async function noteFailure(req) {
  const s = await store(), k = ipKey(req), a = await s.get(k, { type: 'json' });
  const fresh = !a || Date.now() - a.first >= 15 * 60e3;
  await s.setJSON(k, { count: fresh ? 1 : a.count + 1, first: fresh ? Date.now() : a.first });
}
export async function clearFailures(req) { await (await store()).setJSON(ipKey(req), { count: 0, first: 0 }); }

/* ---------- Yedek: ons (USD) x dolar/TL hesabı ---------- */
const GRAM_PER_OUNCE = 31.1035;
// Saflık (22 ayar = 916/1000) ve ağırlıklara dayalı has altın katsayıları
const COEF = { ALTIN: 1, KULCEALTIN: 1, AYAR22: 0.916, CEYREK_YENI: 1.75 * 0.916, CEYREK_ESKI: 1.75 * 0.916,
  YARIM_YENI: 3.5 * 0.916, YARIM_ESKI: 3.5 * 0.916, TEK_YENI: 7 * 0.916, TEK_ESKI: 7 * 0.916,
  ATA_YENI: 7.216 * 0.916, ATA_ESKI: 7.216 * 0.916, ATA5_YENI: 36.08 * 0.916, ATA5_ESKI: 36.08 * 0.916,
  GREMESE_YENI: 17.5 * 0.916, GREMESE_ESKI: 17.5 * 0.916, AYAR14: 0.585 };
const memo = {};
async function cached(key, ttl, fn) {
  const m = memo[key];
  if (m && Date.now() - m.at < ttl) return m.v;
  const v = await fn(); memo[key] = { at: Date.now(), v }; return v;
}
export const fetchOns = () => cached('ons', 30e3, async () => {
  const url = process.env.ONS_ENDPOINT || 'https://api.gold-api.com/price/XAU';
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => { throw new Error('Ons fiyat kaynağına ulaşılamadı'); });
  if (!res.ok) throw new Error('Ons fiyat kaynağı HTTP ' + res.status);
  const j = await res.json().catch(() => ({}));
  const price = parseNum(j.price ?? j.priceUsd);
  if (!(price > 100 && price < 100000)) throw new Error('Ons fiyatı geçersiz');
  return { price, time: j.updatedAt || null };
});
export const fetchTcmb = () => cached('tcmb', 600e3, async () => {
  const url = process.env.TCMB_ENDPOINT || 'https://www.tcmb.gov.tr/kurlar/today.xml';
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => { throw new Error('TCMB kuruna ulaşılamadı'); });
  if (!res.ok) throw new Error('TCMB HTTP ' + res.status);
  const xml = await res.text(), out = {};
  for (const c of ['USD', 'EUR', 'GBP']) {
    const m = xml.match(new RegExp('<Currency[^>]*Kod="' + c + '"[\\s\\S]*?<ForexBuying>([^<]*)</ForexBuying>\\s*<ForexSelling>([^<]*)</ForexSelling>'));
    const buy = m ? parseNum(m[1]) : NaN, sell = m ? parseNum(m[2]) : NaN;
    if (buy > 0 && sell > 0) out[c] = { buy, sell };
  }
  if (!out.USD) throw new Error('TCMB dolar kuru okunamadı');
  return out;
});
export const fetchUsdTry = async () => (await fetchTcmb()).USD.sell;
const CUR = [['USDTRY', 'USD', 'Dolar'], ['EURTRY', 'EUR', 'Euro'], ['GBPTRY', 'GBP', 'Sterlin']];
/** Kur şeridi: önce Harem verisi, yoksa TCMB. Alınamayan kur listeden çıkar (uydurma yok). */
export async function getRates(raw) {
  let tc = null; const out = [];
  for (const [k, code, label] of CUR) {
    let r = raw[k];
    if (!r) { tc ??= await fetchTcmb().catch(() => ({})); const t = tc[code]; r = t && { alis: t.buy, satis: t.sell }; }
    if (r) out.push({ code, label, buy: r.alis, sell: r.satis });
  }
  if (raw.ONS) out.push({ code: 'ONS', label: 'Ons Altın ($)', buy: raw.ONS.alis, sell: raw.ONS.satis });
  return out;
}
export function deriveRaw(ons, usdtry) {
  const mid = (ons * usdtry) / GRAM_PER_OUNCE, data = {};
  for (const [k, c] of Object.entries(COEF)) data[k] = { alis: mid * c, satis: mid * c };
  data.ONS = { alis: ons, satis: ons };
  return data;
}
/** Önce Harem; olmazsa (ve izinliyse) ons x dolar hesabı. Hiçbiri olmazsa hata fırlatır. */
export async function getRaw({ force = false, fallback = true } = {}) {
  let hasfiyatError = null;
  if (process.env.HASFIYAT_API_KEY) {
    try {
      const hf = await fetchHasfiyat({ force });
      return { data: hf.data, source: 'hasfiyat', sourceTime: hf.sourceTime, hasfiyatError: null, haremError: null };
    } catch (e) { hasfiyatError = e.message; }
  }
  try {
    const h = await fetchHarem({ force });
    return { data: h.data, source: 'harem', sourceTime: h.sourceTime, hasfiyatError, haremError: null };
  } catch (e) {
    if (!fallback) throw e;
    try {
      const [ons, usd] = await Promise.all([fetchOns(), fetchUsdTry()]);
      return { data: deriveRaw(ons.price, usd), source: 'hesaplama', sourceTime: ons.time, hasfiyatError, haremError: e.message };
    } catch (e2) { throw new Error((hasfiyatError ? 'Hasfiyat: ' + hasfiyatError + ' | ' : '') + e.message + ' | Yedek: ' + e2.message); }
  }
}
