// api/push/send.js — Envía una push manual a suscriptores.
//
// POST { title, body, url, eventId, tag }
// - Sin eventId: envía a TODAS las suscripciones.
// - Con eventId: solo a las suscripciones de ese evento (y a las generales).
// Las suscripciones que responden 404/410 se eliminan automáticamente.
//
// Seguridad: si existe PUSH_ADMIN_TOKEN en el entorno, la petición debe
// traerlo como `Authorization: Bearer <token>` o `X-Push-Token: <token>`.
// Si no está definido, cualquiera con la URL podría enviar push: en
// producción hay que definirlo en Vercel (ver .env.example). El cron
// interno (api/cron/push.js) no pasa por aquí: llama a la librería
// directamente, así que este token no afecta a los avisos automáticos.

import {
  cors,
  readJsonBody,
  getVapid,
  loadSubscriptions,
  saveSubscriptions,
  sendPushToSubscriptions,
} from "../_helpers.js";

export default async function handler(req, res) {
  if (cors(req, res)) return; // preflight OPTIONS
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Solo POST" });
  }

  // Token de administrador opcional pero recomendado en producción.
  const adminToken = process.env.PUSH_ADMIN_TOKEN;
  if (adminToken) {
    const given =
      (req.headers.authorization || "").replace(/^Bearer\s+/i, "") ||
      req.headers["x-push-token"];
    if (given !== adminToken) {
      return res.status(401).json({ error: "No autorizado" });
    }
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({ error: "Body JSON inválido" });
  }

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!title) return res.status(400).json({ error: "title requerido" });
  const text = typeof body?.body === "string" ? body.body.slice(0, 200) : "";
  const url = typeof body?.url === "string" ? body.url : "/";
  const eventId = typeof body?.eventId === "string" ? body.eventId : undefined;
  const tag = typeof body?.tag === "string" ? body.tag : eventId || "2dtoday";

  if (!getVapid()) {
    return res.status(503).json({ error: "VAPID no configurado en Vercel" });
  }

  try {
    const subs = await loadSubscriptions();
    // Destinatarios: los de este evento + los generales (sin eventId).
    const targets = eventId
      ? subs.filter((s) => !s.eventId || s.eventId === eventId)
      : subs;
    if (targets.length === 0) {
      return res.status(200).json({ ok: true, sent: 0, failed: 0, removed: 0 });
    }

    const result = await sendPushToSubscriptions(targets, {
      title,
      body: text,
      url,
      tag,
      ...(eventId ? { eventId } : {}),
    });

    // Limpieza: borrar suscripciones expiradas (404/410).
    let removed = 0;
    if (result.expired.length > 0) {
      const expiredSet = new Set(result.expired);
      const kept = subs.filter((s) => !expiredSet.has(s.endpoint));
      removed = subs.length - kept.length;
      if (removed > 0) await saveSubscriptions(kept);
    }

    return res.status(200).json({
      ok: true,
      sent: result.sent,
      failed: result.failed,
      removed,
    });
  } catch (e) {
    console.error("send falló:", e);
    const status = /KV no configurado/.test(e.message) ? 503 : 500;
    return res.status(status).json({ error: e.message });
  }
}
