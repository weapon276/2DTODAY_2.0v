// api/_helpers.js — Utilidades compartidas por las Vercel Functions de push.
//
// Los archivos que empiezan con "_" dentro de api/ NO se publican como
// funciones en Vercel: son solo módulos internos que importan los handlers.
//
// Almacenamiento de suscripciones:
//  - En producción (Vercel): Vercel KV (Upstash) por su REST API con fetch.
//    No se añade ninguna dependencia extra para esto.
//  - SOLO en desarrollo local (sin variables KV y fuera de Vercel):
//    archivo data/subscriptions.json (y data/notified.json).
//    En producción NUNCA se usa archivo: el filesystem de una Function es
//    efímero y cada invocación vería datos distintos. Si en Vercel no hay
//    KV configurado, las funciones devuelven 503 en vez de fingir que
//    guardaron algo.

import fs from "node:fs";
import path from "node:path";
import webpush from "web-push";

// ---------------------------------------------------------------------------
// CORS: solo los dos dominios oficiales de 2DTODAY.
// ---------------------------------------------------------------------------
export const ALLOWED_ORIGINS = new Set([
  "https://www.2dtoday.com.mx",
  "https://2dtoday.com.mx",
]);

// Devuelve las cabeceras CORS para esta petición (vacío si el origen no es
// uno de los permitidos) y si es una preflight OPTIONS.
/* Inicio de cors */
export function cors(req, res) {
  const origin = req.headers?.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Push-Token");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true; // petición ya respondida
  }
  return false;
}
/* Fin de cors */

// ---------------------------------------------------------------------------
// Lectura del body JSON (Vercel ya lo parsea a veces; si viene como texto
// o stream, se parsea aquí).
// ---------------------------------------------------------------------------
/* Inicio de readJsonBody */
export async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      return req.body.trim() ? JSON.parse(req.body) : {};
    }
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  return text.trim() ? JSON.parse(text) : {};
}
/* Fin de readJsonBody */

// ---------------------------------------------------------------------------
// Vercel KV por REST API de Upstash (sin dependencia extra).
// ---------------------------------------------------------------------------
const SUBS_KEY = "2dtoday:push:subs"; // array JSON de suscripciones
const NOTIFIED_KEY = "2dtoday:push:notified"; // objeto JSON { "id@fecha": ISO }

/* Inicio de isKVConfigured */
export function isKVConfigured() {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}
/* Fin de isKVConfigured */

// Modo de almacenamiento efectivo: "kv" en producción, "file" solo en local.
/* Inicio de storageMode */
export function storageMode() {
  if (isKVConfigured()) return "kv";
  return "file";
}
/* Fin de storageMode */

/* Inicio de kvBase */
function kvBase() {
  return process.env.KV_REST_API_URL.replace(/\/+$/, "");
}
/* Fin de kvBase */

/* Inicio de kvGet */
async function kvGet(key) {
  const r = await fetch(`${kvBase()}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` },
  });
  const data = await r.json();
  if (!r.ok || data.error) {
    throw new Error(`KV GET ${key} falló: ${data.error || r.status}`);
  }
  return data.result ?? null; // string JSON o null si no existe
}
/* Fin de kvGet */

/* Inicio de kvSet */
async function kvSet(key, value) {
  const r = await fetch(`${kvBase()}/set/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`,
      "Content-Type": "text/plain",
    },
    body: value,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) {
    throw new Error(`KV SET ${key} falló: ${data.error || r.status}`);
  }
}
/* Fin de kvSet */

// ---------------------------------------------------------------------------
// Archivo local (SOLO desarrollo). En Vercel sin KV se lanza error, nunca
// se escribe a disco.
// ---------------------------------------------------------------------------
/* Inicio de dataFile */
function dataFile(name) {
  return path.join(process.cwd(), "data", name);
}
/* Fin de dataFile */

/* Inicio de readLocalJson */
function readLocalJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(dataFile(name), "utf8"));
  } catch {
    return fallback;
  }
}
/* Fin de readLocalJson */

/* Inicio de writeLocalJson */
function writeLocalJson(name, value) {
  const file = dataFile(name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}
/* Fin de writeLocalJson */

/* Inicio de assertStorageAvailable */
function assertStorageAvailable() {
  // En Vercel (VERCEL=1) sin KV no hay almacenamiento válido: fallar claro.
  if (!isKVConfigured() && process.env.VERCEL === "1") {
    throw new Error(
      "KV no configurado: define KV_REST_API_URL y KV_REST_API_TOKEN en Vercel"
    );
  }
}
/* Fin de assertStorageAvailable */

// ---------------------------------------------------------------------------
// Suscripciones: [{ endpoint, keys: { p256dh, auth }, eventId?, createdAt }]
// ---------------------------------------------------------------------------
/* Inicio de loadSubscriptions */
export async function loadSubscriptions() {
  assertStorageAvailable();
  if (isKVConfigured()) {
    const raw = await kvGet(SUBS_KEY);
    return raw ? JSON.parse(raw) : [];
  }
  return readLocalJson("subscriptions.json", []);
}
/* Fin de loadSubscriptions */

/* Inicio de saveSubscriptions */
export async function saveSubscriptions(list) {
  assertStorageAvailable();
  if (isKVConfigured()) {
    await kvSet(SUBS_KEY, JSON.stringify(list));
    return;
  }
  writeLocalJson("subscriptions.json", list);
}
/* Fin de saveSubscriptions */

// ---------------------------------------------------------------------------
// Registro de eventos ya avisados (idempotencia del cron):
// { "eventId@start_date": "2026-12-13T15:00:00.000Z" }
// ---------------------------------------------------------------------------
/* Inicio de loadNotified */
export async function loadNotified() {
  assertStorageAvailable();
  if (isKVConfigured()) {
    const raw = await kvGet(NOTIFIED_KEY);
    return raw ? JSON.parse(raw) : {};
  }
  return readLocalJson("notified.json", {});
}
/* Fin de loadNotified */

/* Inicio de saveNotified */
export async function saveNotified(map) {
  assertStorageAvailable();
  if (isKVConfigured()) {
    await kvSet(NOTIFIED_KEY, JSON.stringify(map));
    return;
  }
  writeLocalJson("notified.json", map);
}
/* Fin de saveNotified */

// ---------------------------------------------------------------------------
// VAPID (web-push). Las claves viven SOLO en variables de entorno de Vercel.
// ---------------------------------------------------------------------------
/* Inicio de getVapid */
export function getVapid() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:contacto@2dtoday.com.mx";
  if (!publicKey || !privateKey) return null;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return { publicKey, privateKey, subject };
}
/* Fin de getVapid */

// Envía el payload a una lista de suscripciones.
// Devuelve { sent, failed, expired: [endpoint, ...] }.
// Las suscripciones 404/410 (navegador dado de baja) se reportan como
// expiradas para que quien llama las elimine del almacén.
/* Inicio de sendPushToSubscriptions */
export async function sendPushToSubscriptions(subs, payload) {
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const expired = [];
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, body);
        sent += 1;
      } catch (e) {
        failed += 1;
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          expired.push(sub.endpoint);
        } else {
          console.error("push falló para", sub.endpoint, e?.message || e);
        }
      }
    })
  );
  return { sent, failed, expired };
}
/* Fin de sendPushToSubscriptions */
