import { idOf, load, publicKey, push, remove, save } from './_lib/device.js';
import { check, checkEndpoint, Invalid } from './_lib/validate.js';

const json = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, message) => json(status, { error: { message } });

const route = (fn) => async (request) => {
  try {
    // A custom header cannot be sent from another site without permission, which this API never gives.
    if (request.headers.get('x-habit-client') !== 'web') return fail(403, 'So‘rov rad etildi.');
    const text = await request.text();
    if (text.length > 200_000) return fail(413, 'Eslatmalar juda ko‘p.');
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      return fail(400, 'Ma’lumot noto‘g‘ri.');
    }
    return await fn(body);
  } catch (e) {
    if (e instanceof Invalid) return fail(422, e.message);
    console.error(e);
    return fail(500, 'Server bilan bog‘lanib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.');
  }
};

export const GET = () => json(200, { public_key: publicKey() });

/** Replaces everything this phone should be reminded of. */
export const PUT = route(async (body) => json(200, { next: await save(check(body)) }));

export const DELETE = route(async (body) => {
  await remove(idOf(checkEndpoint(body?.endpoint)));
  return json(200, { ok: true });
});

/** A test notification, right away. */
export const POST = route(async (body) => {
  const id = idOf(checkEndpoint(body?.endpoint));
  const device = await load(id);
  if (!device) return fail(404, 'Bu qurilma topilmadi. Bildirishnomalarni o‘chirib, qayta yoqing.');
  const result = await push(device.subscription, { id: 'sinov', title: 'HABIT', text: 'Bildirishnomalar ishlayapti.', url: '/' });
  if (result === 'sent') return json(200, { ok: true });
  if (result === 'gone') {
    await remove(id);
    return fail(410, 'Bildirishnoma manzili eskirgan. Bildirishnomalarni o‘chirib, qayta yoqing.');
  }
  return fail(502, 'Bildirishnoma xizmati javob bermadi. Birozdan so‘ng qayta urinib ko‘ring.');
});
