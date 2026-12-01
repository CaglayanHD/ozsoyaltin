import { json, authConfigured, passwordMatches, signToken, isLocked, noteFailure, clearFailures } from './_lib.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Yöntem desteklenmiyor.' }, 405);
  if (!authConfigured()) return json({ error: 'Sunucuda ADMIN_PASSWORD ve SESSION_SECRET (en az 16 karakter) tanımlı değil.' }, 500);
  try {
    if (await isLocked(req)) return json({ error: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
    let body = {};
    try { body = await req.json(); } catch {}
    if (typeof body.password !== 'string' || !passwordMatches(body.password)) {
      await noteFailure(req);
      return json({ error: 'Şifre hatalı.' }, 401);
    }
    await clearFailures(req);
    return json({ token: signToken() });
  } catch (e) {
    console.error('login error:', e.message);
    return json({ error: 'Sunucu hatası.' }, 500);
  }
};
export const config = { path: '/api/admin/login' };
