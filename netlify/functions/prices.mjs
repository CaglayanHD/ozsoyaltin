import { json, getRaw, getRates, loadConfig, priceOf } from './_lib.mjs';

export default async () => {
  try {
    const cfg = await loadConfig();
    const { data, source, sourceTime } = await getRaw({ fallback: cfg.fallback });
    const products = cfg.products.filter((p) => p.visible).map((p) => {
      const { buy, sell } = priceOf(p, data);
      return { id: p.id, name: p.name, buy, sell };
    });
    const rates = await getRates(data).catch(() => []);
    return json({ ok: true, source, rates, fetchedAt: new Date().toISOString(), sourceTime, products });
  } catch (e) {
    console.error('prices error:', e.message);
    return json({ ok: false, error: 'Fiyat bağlantısı geçici olarak çalışmıyor.' }, 503);
  }
};
export const config = { path: '/api/prices' };
