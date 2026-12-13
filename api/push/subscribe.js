// api/push/subscribe.js — Guarda una suscripción Web Push.
//
// El frontend (Service Worker) llama aquí con POST:
//   { subscription: { endpoint, keys: { p256dh, auth } }, eventId? }
// - Sin eventId: suscripción general (recibe avisos de todos los eventos).
// - Con eventId: solo avisos de ese evento.
// Si el mismo endpoint+eventId ya existe, se actualizan sus claves.
// Sin secretos hardcodeados: el almacenamiento es Vercel KV o, SOLO en
// desarrollo local, data/subscriptions.json (ver api/_helpers.js).

import {
  cors,
  readJsonBody,
  getVapid,
  loadSubscriptions,
  saveSubscriptions,
  storageMode,
} from "../_helpers.js";

export default async function handler(req, res) {
  if (cors(req, res)) return; // preflight OPTIONS

  // GET: devuelve SOLO la clave VAPID pública para que el frontend
  // (js/push-client.js) pueda suscribirse. La privada nunca sale del servidor.
  if (req.method === "GET") {
    const vapid = getVapid();
    if (!vapid) {
      return res.status(503).json({ error: "VAPID no configurado en Vercel" });
    }
    return res.status(200).json({ vapidPublicKey: vapid.publicKey });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Solo GET o POST" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({ error: "Body JSON inválido" });
  }

  const subscription = body?.subscription;
  const eventId = typeof body?.eventId === "string" ? body.eventId : undefined;

  // Validación mínima de la suscripción PushSubscription del navegador.
  if (
    !subscription ||
    typeof subscription.endpoint !== "string" ||
    !subscription.endpoint.startsWith("https://") ||
    !subscription.keys?.p256dh ||
    !subscription.keys?.auth
  ) {
    return res.status(400).json({ error: "subscription inválida" });
  }

  try {
    const subs = await loadSubscriptions();
    const now = new Date().toISOString();
    const idx = subs.findIndex(
      (s) => s.endpoint === subscription.endpoint && (s.eventId || undefined) === eventId
    );
    const record = {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
      ...(eventId ? { eventId } : {}),
      createdAt: idx >= 0 ? subs[idx].createdAt : now,
      updatedAt: now,
    };
    if (idx >= 0) subs[idx] = record;
    else subs.push(record);
    await saveSubscriptions(subs);
    return res.status(201).json({
      ok: true,
      eventId: eventId ?? null,
      total: subs.length,
      storage: storageMode(),
    });
  } catch (e) {
    console.error("subscribe falló:", e);
    // Sin KV en producción devolvemos 503 (no se finge un guardado).
    const status = /KV no configurado/.test(e.message) ? 503 : 500;
    return res.status(status).json({ error: e.message });
  }
}
