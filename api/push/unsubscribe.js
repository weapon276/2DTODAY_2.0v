// api/push/unsubscribe.js — Elimina una suscripción Web Push.
//
// El frontend llama aquí con POST:
//   { endpoint, eventId? }
// - Sin eventId: elimina todas las suscripciones de ese endpoint.
// - Con eventId: elimina solo la suscripción de ese evento.
// Idempotente: si no existía, devuelve removed: 0 sin error.

import {
  cors,
  readJsonBody,
  loadSubscriptions,
  saveSubscriptions,
} from "../_helpers.js";

export default async function handler(req, res) {
  if (cors(req, res)) return; // preflight OPTIONS
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Solo POST" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({ error: "Body JSON inválido" });
  }

  const endpoint = body?.endpoint;
  const eventId = typeof body?.eventId === "string" ? body.eventId : undefined;
  if (typeof endpoint !== "string" || !endpoint) {
    return res.status(400).json({ error: "endpoint requerido" });
  }

  try {
    const subs = await loadSubscriptions();
    const kept = subs.filter(
      (s) =>
        !(s.endpoint === endpoint && (eventId === undefined || s.eventId === eventId))
    );
    const removed = subs.length - kept.length;
    if (removed > 0) await saveSubscriptions(kept);
    return res.status(200).json({ ok: true, removed });
  } catch (e) {
    console.error("unsubscribe falló:", e);
    const status = /KV no configurado/.test(e.message) ? 503 : 500;
    return res.status(status).json({ error: e.message });
  }
}
