// api/_seguridad.js — Seguridad y almacenamiento compartidos por auth,
// planes, grupos y reseñas de 2DTODAY. Sin dependencias nuevas: solo
// node:crypto y fetch (KV por REST, mismo patrón que api/_helpers.js).
//
// Reglas:
//  - Sin KV configurado NO se finge guardado: requireKV() responde 503.
//  - No hay SQL. Las claves KV se construyen solo con valores ya validados
//    (uuid, código de grupo, hash sha256) y se verifican con regex estricta
//    antes de cada comando. Los comandos viajan como arreglo JSON
//    (["GET", clave]) vía POST: nunca se interpola entrada en la URL.
//  - Contraseñas: scrypt con salt aleatorio, comparación timingSafeEqual.
//  - Sesión: token opaco aleatorio; en KV solo se guarda su sha256.
//    Cookie httpOnly + SameSite=Lax (+ Secure en https/Vercel).

import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);

// ---------------------------------------------------------------- KV (REST)
/* Inicio de kvConfig */
function kvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}
/* Fin de kvConfig */
/* Inicio de kvConfigured */
export function kvConfigured() { return Boolean(kvConfig()); }
/* Fin de kvConfigured */

// Clave válida: prefijo fijo + segmentos seguros. Nada de entrada cruda.
const KEY_RE = /^2dtoday:v1:[a-z-]+:[A-Za-z0-9_-]{1,80}$/;
/* Inicio de kvKey */
export function kvKey(tipo, id) {
  const key = `2dtoday:v1:${tipo}:${id}`;
  if (!KEY_RE.test(key)) throw new Error("clave KV inválida");
  return key;
}
/* Fin de kvKey */
export const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

/* Inicio de kvCmd */
async function kvCmd(args) {
  const cfg = kvConfig();
  if (!cfg) throw Object.assign(new Error("KV no configurado"), { code: "KV_MISSING" });
  const r = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args), // arreglo: sin concatenación ni inyección
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) throw new Error(`KV ${args[0]} falló (${r.status})`);
  return data.result ?? null;
}
/* Fin de kvCmd */
/* Inicio de kvGetJSON */
export async function kvGetJSON(key) {
  if (!KEY_RE.test(key)) throw new Error("clave KV inválida");
  const raw = await kvCmd(["GET", key]);
  if (raw == null) return null;
  try { return typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return null; }
}
/* Fin de kvGetJSON */
// opts: { exSegundos, nx } — nx=true solo escribe si no existe (devuelve bool)
/* Inicio de kvSetJSON */
export async function kvSetJSON(key, value, opts = {}) {
  if (!KEY_RE.test(key)) throw new Error("clave KV inválida");
  const args = ["SET", key, JSON.stringify(value)];
  if (opts.nx) args.push("NX");
  if (opts.exSegundos) args.push("EX", String(Math.floor(opts.exSegundos)));
  const r = await kvCmd(args);
  return r === "OK";
}
/* Fin de kvSetJSON */
/* Inicio de kvDel */
export async function kvDel(key) {
  if (!KEY_RE.test(key)) throw new Error("clave KV inválida");
  return kvCmd(["DEL", key]);
}
/* Fin de kvDel */

// ------------------------------------------------------- Respuestas y CSRF
/* Inicio de json */
export function json(res, status, obj) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  return res.status(status).json(obj);
}
/* Fin de json */
export const err = (res, status, mensaje) => json(res, status, { ok: false, error: mensaje });

/* Inicio de requireKV */
export function requireKV(res) {
  if (kvConfigured()) return true;
  err(res, 503, "La cuenta real aún no está activa: falta configurar el almacenamiento (KV) en Vercel. Nada se guardó.");
  return false;
}
/* Fin de requireKV */

// CSRF: SameSite=Lax en la cookie + verificación de Origin en escrituras.
// Si el navegador manda Origin, debe ser el mismo host (o dominio oficial).
const ORIGINS_OK = new Set(["https://www.2dtoday.com.mx", "https://2dtoday.com.mx"]);
/* Inicio de originOk */
export function originOk(req) {
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  const origin = req.headers.origin;
  if (!origin) return true; // clientes no-navegador; la cookie SameSite protege el navegador
  if (ORIGINS_OK.has(origin)) return true;
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host || "";
    return new URL(origin).host === host;
  } catch { return false; }
}
/* Fin de originOk */
/* Inicio de guardPost */
export function guardPost(req, res) {
  if (req.method !== "POST") { err(res, 405, "Método no permitido."); return false; }
  if (!originOk(req)) { err(res, 403, "Origen no permitido."); return false; }
  return true;
}
/* Fin de guardPost */
/* Inicio de guardGet */
export function guardGet(req, res) {
  if (req.method !== "GET") { err(res, 405, "Método no permitido."); return false; }
  return true;
}
/* Fin de guardGet */

// Body JSON con límite de tamaño y tipo de contenido estricto.
/* Inicio de readBody */
export async function readBody(req, res, maxBytes = 32768) {
  const ct = String(req.headers["content-type"] || "");
  if (ct && !ct.includes("application/json")) { err(res, 415, "Se espera JSON."); return null; }
  let raw;
  if (req.body !== undefined && req.body !== null) {
    raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  } else {
    const chunks = []; let total = 0;
    for await (const c of req) { total += c.length; if (total > maxBytes) { err(res, 413, "Cuerpo demasiado grande."); return null; } chunks.push(c); }
    raw = Buffer.concat(chunks).toString("utf8");
  }
  if (Buffer.byteLength(raw) > maxBytes) { err(res, 413, "Cuerpo demasiado grande."); return null; }
  if (!raw.trim()) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) { err(res, 400, "JSON inválido."); return null; }
    return v;
  } catch { err(res, 400, "JSON inválido."); return null; }
}
/* Fin de readBody */

// ------------------------------------------------------------ Rate limiting
const memRL = new Map(); // respaldo si KV falla; ventana fija por IP+scope
/* Inicio de rateLimit */
export async function rateLimit(req, res, scope, max, ventanaSeg) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "desconocida").split(",")[0].trim().slice(0, 64);
  const id = sha256(`${scope}:${ip}`).slice(0, 40);
  let count;
  try {
    count = await kvCmd(["INCR", kvKey("rl", id)]);
    if (count === 1) await kvCmd(["EXPIRE", kvKey("rl", id), String(ventanaSeg)]);
  } catch {
    const now = Date.now();
    const e = memRL.get(id);
    if (!e || e.exp < now) { memRL.set(id, { n: 1, exp: now + ventanaSeg * 1000 }); count = 1; }
    else { e.n += 1; count = e.n; }
    if (memRL.size > 5000) memRL.clear();
  }
  if (count > max) { res.setHeader("Retry-After", String(ventanaSeg)); err(res, 429, "Demasiados intentos. Espera un momento e inténtalo de nuevo."); return false; }
  return true;
}
/* Fin de rateLimit */

// --------------------------------------------------------------- Validación
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
/* Inicio de validEmail */
export function validEmail(v) {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null;
}
/* Fin de validEmail */
/* Inicio de validTexto */
export function validTexto(v, min, max) {
  if (typeof v !== "string") return null;
  const t = v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return t.length >= min && t.length <= max ? t : null;
}
/* Fin de validTexto */
/* Inicio de validPassword */
export function validPassword(v) {
  return typeof v === "string" && v.length >= 10 && v.length <= 128 ? v : null;
}
/* Fin de validPassword */
/* Inicio de validCodigo */
export function validCodigo(v) {
  if (typeof v !== "string") return null;
  const c = v.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{6}$/.test(c) ? c : null;
}
/* Fin de validCodigo */
/* Inicio de validId */
export function validId(v, max = 80) {
  return typeof v === "string" && new RegExp(`^[A-Za-z0-9_-]{1,${max}}$`).test(v) ? v : null;
}
/* Fin de validId */
// Copia profunda saneada de un objeto del cliente (planes): profundidad,
// número de claves/elementos y longitud de strings acotados.
/* Inicio de sanitizeDeep */
export function sanitizeDeep(v, depth = 0) {
  if (depth > 5) return null;
  if (typeof v === "string") return v.slice(0, 2000);
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "boolean" || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 60).map((x) => sanitizeDeep(x, depth + 1));
  if (typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).slice(0, 60)) {
      if (/^(__proto__|constructor|prototype)$/.test(k)) continue;
      out[k.slice(0, 80)] = sanitizeDeep(v[k], depth + 1);
    }
    return out;
  }
  return null;
}
/* Fin de sanitizeDeep */

// ------------------------------------------------------- Contraseñas/sesión
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
/* Inicio de hashPassword */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}
/* Fin de hashPassword */
/* Inicio de verifyPassword */
export async function verifyPassword(password, stored) {
  try {
    const [, N, r, p, saltB64, hashB64] = String(stored).split("$");
    const esperado = Buffer.from(hashB64, "base64");
    const calculado = await scrypt(password, Buffer.from(saltB64, "base64"), esperado.length,
      { N: +N, r: +r, p: +p, maxmem: SCRYPT.maxmem });
    return calculado.length === esperado.length && crypto.timingSafeEqual(calculado, esperado);
  } catch { return false; }
}
/* Fin de verifyPassword */
// Hash señuelo: el login sin usuario tarda lo mismo (no revela existencia).
let dummyHash = null;
/* Inicio de verifyDummy */
export async function verifyDummy(password) {
  if (!dummyHash) dummyHash = await hashPassword(crypto.randomBytes(24).toString("base64"));
  await verifyPassword(password, dummyHash);
}
/* Fin de verifyDummy */

export const COOKIE = "2dtoday_sesion";
export const SESION_SEGUNDOS = 60 * 60 * 24 * 30; // 30 días
/* Inicio de cookieAttrs */
function cookieAttrs(req, maxAge) {
  const https = req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
  // Secure siempre en producción https; en Laragon http se omite para poder probar.
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? "; Secure" : ""}`;
}
/* Fin de cookieAttrs */
/* Inicio de crearSesion */
export async function crearSesion(req, res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await kvSetJSON(kvKey("sesion", sha256(token)),
    { userId, creadaEn: new Date().toISOString() }, { exSegundos: SESION_SEGUNDOS });
  res.setHeader("Set-Cookie", `${COOKIE}=${token}; ${cookieAttrs(req, SESION_SEGUNDOS)}`);
}
/* Fin de crearSesion */
/* Inicio de tokenDeCookie */
function tokenDeCookie(req) {
  const raw = req.headers.cookie || "";
  for (const parte of raw.split(";")) {
    const [k, ...rest] = parte.trim().split("=");
    if (k === COOKIE) {
      const t = rest.join("=");
      return /^[A-Za-z0-9_-]{20,128}$/.test(t) ? t : null;
    }
  }
  return null;
}
/* Fin de tokenDeCookie */
/* Inicio de usuarioDeSesion */
export async function usuarioDeSesion(req) {
  const token = tokenDeCookie(req);
  if (!token || !kvConfigured()) return null;
  const sesion = await kvGetJSON(kvKey("sesion", sha256(token)));
  if (!sesion?.userId || !validId(sesion.userId, 64)) return null;
  const user = await kvGetJSON(kvKey("usuario", sesion.userId));
  return user && user.id === sesion.userId ? user : null;
}
/* Fin de usuarioDeSesion */
/* Inicio de cerrarSesion */
export async function cerrarSesion(req, res) {
  const token = tokenDeCookie(req);
  if (token && kvConfigured()) await kvDel(kvKey("sesion", sha256(token))).catch(() => {});
  res.setHeader("Set-Cookie", `${COOKIE}=; ${cookieAttrs(req, 0)}`);
}
/* Fin de cerrarSesion */
/* Inicio de requireUser */
export async function requireUser(req, res) {
  const user = await usuarioDeSesion(req);
  if (!user) { err(res, 401, "Inicia sesión para continuar."); return null; }
  return user;
}
/* Fin de requireUser */
export const publicUser = (u) => ({ id: u.id, nombre: u.nombre, email: u.email, creadoEn: u.creadoEn });
export const nuevoId = () => crypto.randomUUID();
/* Inicio de nuevoCodigoGrupo */
export function nuevoCodigoGrupo() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin O/0/I/1/L confusos
  return Array.from(crypto.randomBytes(6), (b) => abc[b % abc.length]).join("");
}
/* Fin de nuevoCodigoGrupo */
// Envoltura: cualquier fallo interno = 500 genérico, sin filtrar detalles.
/* Inicio de handler */
export function handler(fn) {
  return async (req, res) => {
    try { await fn(req, res); }
    catch (e) {
      console.error("api error:", e?.message || "desconocido"); // nunca bodies ni contraseñas
      if (!res.headersSent) err(res, 500, "Algo salió mal. Inténtalo de nuevo.");
    }
  };
}
/* Fin de handler */
