import { DEFAULT_PRODUCTS, json, verifyRequest, loadConfig, saveConfig, validateProducts, getRaw } from './_lib.mjs';

export default async (req) => {
  if (!verifyRequest(req)) return json({ error: 'Oturum geçersiz. Lütfen tekrar giriş yapın.' }, 401);
  try {
    if (req.method === 'GET') {
      const cfg = await loadConfig();
      let raw = null, source = null, rawError = null, haremError = null, hasfiyatError = null;
      try { const r = await getRaw({ force: true, fallback: cfg.fallback }); raw = r.data; source = r.source; haremError = r.haremError; hasfiyatError = r.hasfiyatError; }
      catch (e) { rawError = e.message; }
      return json({ defaults: DEFAULT_PRODUCTS, config: cfg, raw, source, rawError, haremError, hasfiyatError });
    }
    if (req.method === 'PUT') {
      let body = {};
      try { body = await req.json(); } catch {}
      const v = validateProducts(body.products);
      if (v.error) return json({ error: v.error }, 400);
      return json({ config: await saveConfig(v.products, body.fallback) });
    }
    return json({ error: 'Yöntem desteklenmiyor.' }, 405);
  } catch (e) {
    console.error('admin-config error:', e.message);
    return json({ error: 'Sunucu hatası.' }, 500);
  }
};
export const config = { path: '/api/admin/config' };
