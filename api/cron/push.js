// api/cron/push.js — Vercel Cron: avisa 60 min antes de que empiece un evento.
//
// Se ejecuta cada 15 minutos (ver "crons" en vercel.json). En cada pasada:
//  1. Lee eventos.json (archivo incluido en el bundle o, si falla, lo
//     descarga de la propia web pública).
//  2. Busca eventos que empiezan en los próximos 60 minutos.
//  3. Envía una push a sus suscriptores (los de ese evento + los generales)
//     con título del evento y url /?openEvent=<id>.
//  4. Marca el evento como avisado para no repetirlo (idempotente: si el
//     cron se ejecuta dos veces en la misma ventana, la segunda no reenvía).
//
// Horas: los eventos están en hora local de Guadalajara. México ya no tiene
// horario de verano desde 2022, así que Guadalajara es UTC-6 todo el año.
//
// Seguridad: si existe CRON_SECRET en el entorno, Vercel envía
// `Authorization: Bearer <CRON_SECRET>` en cada invocación del cron y aquí
// se exige. Sin él, cualquiera podría disparar el cron a mano (solo
// reenviaría avisos ya marcados, por la idempotencia).

import fs from "node:fs";
import path from "node:path";
import {
  getVapid,
  loadSubscriptions,
  saveSubscriptions,
  loadNotified,
  saveNotified,
  sendPushToSubscriptions,
} from "../_helpers.js";

const GUADALAJARA_OFFSET_MS = 6 * 60 * 60 * 1000; // UTC-6, sin DST desde 2022
const WINDOW_MS = 60 * 60 * 1000; // avisar eventos que empiezan en ≤ 60 min

// "2026-12-13" + "21:00" (hora de Guadalajara) → milisegundos UTC.
// Devuelve null si la fecha/hora no es válida o falta la hora.
/* Inicio de inicioEventoMs */
function inicioEventoMs(evento) {
  const fecha = evento?.start_date;
  const hora = evento?.start_time;
  if (typeof fecha !== "string" || typeof hora !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  const h = /^(\d{1,2}):(\d{2})/.exec(hora.trim());
  if (!m || !h) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +h[1], +h[2]);
  if (Number.isNaN(utc)) return null;
  return utc + GUADALAJARA_OFFSET_MS; // hora local UTC-6 → UTC
}
/* Fin de inicioEventoMs */

// Lee eventos.json: primero del bundle (vercel.json: functions.includeFiles),
// luego de rutas relativas por si cambia el cwd, y por último de la web.
/* Inicio de cargarEventos */
async function cargarEventos() {
  const candidatos = [
    path.join(process.cwd(), "eventos.json"),
    path.join(process.cwd(), "api", "cron", "..", "..", "eventos.json"),
  ];
  for (const ruta of candidatos) {
    try {
      return JSON.parse(fs.readFileSync(ruta, "utf8"));
    } catch {
      // probar la siguiente
    }
  }
  const site = (process.env.SITE_URL || "https://www.2dtoday.com.mx").replace(/\/+$/, "");
  const r = await fetch(`${site}/eventos.json`);
  if (!r.ok) throw new Error(`No se pudo leer eventos.json (${r.status})`);
  return r.json();
}
/* Fin de cargarEventos */

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Solo GET (Vercel Cron)" });
  }

  // Vercel Cron envía el secreto automáticamente cuando CRON_SECRET existe.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (given !== cronSecret) {
      return res.status(401).json({ error: "No autorizado" });
    }
  }

  if (!getVapid()) {
    return res.status(503).json({ error: "VAPID no configurado en Vercel" });
  }

  try {
    const eventos = await cargarEventos();
    const subs = await loadSubscriptions();
    const notified = await loadNotified();
    const ahora = Date.now();
    const resumen = { revisados: 0, enVentana: [], avisados: [], sinSuscriptores: [] };

    for (const evento of Array.isArray(eventos) ? eventos : []) {
      resumen.revisados += 1;
      const inicio = inicioEventoMs(evento);
      // Sin hora de inicio no se puede avisar con precisión: se salta.
      if (inicio === null) continue;
      // Solo eventos que empiezan en los próximos 60 minutos.
      if (inicio <= ahora || inicio > ahora + WINDOW_MS) continue;

      const clave = `${evento.id}@${evento.start_date}`;
      if (notified[clave]) continue; // ya avisado: idempotencia
      resumen.enVentana.push(evento.id);

      // Suscriptores de este evento + generales (sin eventId).
      const targets = subs.filter((s) => !s.eventId || s.eventId === evento.id);
      if (targets.length === 0) {
        // Sin suscriptores no se marca: si alguien se suscribe dentro de
        // la ventana, la siguiente pasada (15 min) aún podrá avisarle.
        resumen.sinSuscriptores.push(evento.id);
        continue;
      }

      const horaLocal = String(evento.start_time).slice(0, 5);
      const sede = evento.venue_name ? ` en ${evento.venue_name}` : "";
      const result = await sendPushToSubscriptions(targets, {
        title: `Empieza pronto: ${evento.name}`,
        body: `Hoy a las ${horaLocal}${sede}. Toca para verlo en 2DTODAY.`,
        url: `/?openEvent=${encodeURIComponent(evento.id)}`,
        tag: `evento-${evento.id}`,
        eventId: evento.id,
      });

      // Limpieza de suscripciones expiradas (404/410).
      if (result.expired.length > 0) {
        const expiredSet = new Set(result.expired);
        await saveSubscriptions(subs.filter((s) => !expiredSet.has(s.endpoint)));
      }

      // Se marca como avisado aunque algún envío individual fallara: el
      // aviso ya se intentó y reenviarlo sería spam.
      notified[clave] = new Date().toISOString();
      await saveNotified(notified);
      resumen.avisados.push({ id: evento.id, sent: result.sent, failed: result.failed });
    }

    return res.status(200).json({ ok: true, ahora: new Date(ahora).toISOString(), ...resumen });
  } catch (e) {
    console.error("cron push falló:", e);
    const status = /KV no configurado/.test(e.message) ? 503 : 500;
    return res.status(status).json({ error: e.message });
  }
}
