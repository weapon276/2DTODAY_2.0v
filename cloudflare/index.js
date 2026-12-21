/* Inicio de encabezado del Worker */
/* 2DTODAY — Notificaciones push con Cloudflare Workers.
   Worker original de Alan (cintia.weapon276.workers.dev), corregido:
   el error de sintaxis de la línea 420 (un await duplicado fuera de
   scheduled()) impedía desplegarlo y por eso no llegaban los push.
   Flujo: corazón en un evento -> POST /schedule con suscripción +
   evento favorito -> cron avisa 1 día antes y 1 hora antes, sin
   duplicar -> quitar corazón -> POST /unsubscribe de ese evento.
   La clave VAPID privada vive SOLO como secreto de Cloudflare
   (wrangler secret put VAPID_PRIVATE_KEY), nunca en este código.
   v19 añade, en el mismo KV SUBSCRIPTIONS con prefijos separados,
   reseñas públicas (/resenas), calificaciones de Gastronomía
   (/calificaciones, solo negocios) y actividad (/actividad). Esos endpoints
   no necesitan VAPID ni guardan datos sensibles: solo nombre visible
   opcional, estrellas, texto limpio y URLs de fotos. */
import webpush from 'web-push';
/* Fin de encabezado del Worker */

/* Inicio de constantes del Worker */
const DEFAULT_TZ_OFFSET = '-06:00';
const SUB_INDEX = 'idx:subs';
const EVT_INDEX = 'idx:evts';
const subIndexFor = (eventId) => `idx:subs:${eventId}`;
const UN_DIA_MS = 24 * 60 * 60 * 1000;
const UNA_HORA_MS = 60 * 60 * 1000;
const ORIGENES_FIJOS = [
  'https://www.2dtoday.com.mx',
  'https://2dtoday.com.mx',
  'https://weapon276.github.io',
];
/* Prefijos KV de la v19, separados de sub:/evt:/idx: del push. */
const resenasKeyFor = (itemId) => `res:${itemId}`;
const calificacionKeyFor = (itemId) => `cal:${itemId}`;
const ACTIVIDAD_KEY = 'act:feed';
const MAX_RESENAS_POR_ITEM = 100;
const MAX_ACTIVIDAD = 50;
const MAX_NOMBRE = 40;
const MAX_TEXTO_RESENA = 1000;
const MAX_FOTOS_RESENA = 5;
const MAX_URL_FOTO = 500;
const ACCIONES_ACTIVIDAD = new Set(['va-a-asistir', 'asistio', 'reseno']);
/* v21: 'califico' ya no existe para eventos; Gastronomía registra
   su actividad como 'calificó' solo desde /calificaciones con tipo. */
const TIPOS_CALIFICABLES = new Set(['gastronomia', 'negocio', 'restaurante', 'ruta-de-comida']);
/* Límite básico por IP y ruta (POST públicos): peticiones por minuto. */
const RATE_LIMIT_POR_MINUTO = { '/resenas': 10, '/calificaciones': 30, '/actividad': 30 };
/* Fin de constantes del Worker */

/* Inicio de origenPermitido */
function origenPermitido(env, origin) {
  if (!origin) return false;
  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',').map((o) => o.trim()).filter(Boolean);
  if (ORIGENES_FIJOS.includes(origin) || extra.includes(origin)) return true;
  // Laragon/local en cualquier puerto, solo http/https de esta máquina.
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
/* Fin de origenPermitido */

/* Inicio de corsHeaders */
function corsHeaders(env, origin) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (origenPermitido(env, origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}
/* Fin de corsHeaders */

/* Inicio de textoSeguro */
function textoSeguro(valor, maximo) {
  return typeof valor === 'string' ? valor.trim().slice(0, maximo) : '';
}
/* Fin de textoSeguro */

/* Inicio de idSeguro */
function idSeguro(valor) {
  const id = textoSeguro(String(valor ?? ''), 120);
  return /^[A-Za-z0-9._-]+$/.test(id) ? id : '';
}
/* Fin de idSeguro */

/* Inicio de parseEventDate */
function parseEventDate(dateISO) {
  if (!dateISO || typeof dateISO !== 'string' || dateISO.length > 40) return null;
  const hasTz = /(Z|[+-]\d{2}:\d{2})$/.test(dateISO);
  const d = new Date(hasTz ? dateISO : `${dateISO}${DEFAULT_TZ_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}
/* Fin de parseEventDate */

/* Inicio de urlEventoSegura */
function urlEventoSegura(env, url, eventId) {
  const respaldo = `https://www.2dtoday.com.mx/?openEvent=${encodeURIComponent(eventId)}`;
  if (!url || typeof url !== 'string' || url.length > 500) return respaldo;
  try {
    const u = new URL(url);
    if (origenPermitido(env, u.origin)) return u.href;
  } catch { /* se usa el respaldo */ }
  return respaldo;
}
/* Fin de urlEventoSegura */

/* Inicio de suscripcionValida */
function suscripcionValida(subscription) {
  if (!subscription || typeof subscription !== 'object') return false;
  const endpoint = textoSeguro(subscription.endpoint, 1000);
  if (!endpoint.startsWith('https://')) return false;
  try { new URL(endpoint); } catch { return false; }
  const keys = subscription.keys || {};
  const p256dh = textoSeguro(keys.p256dh, 200);
  const auth = textoSeguro(keys.auth, 100);
  return /^[A-Za-z0-9_-]+$/.test(p256dh) && /^[A-Za-z0-9_-]+$/.test(auth);
}
/* Fin de suscripcionValida */

/* Inicio de listAll */
/* Solo para la migración inicial (/admin/rebuild-index). */
async function listAll(kv, prefix) {
  const keys = [];
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    keys.push(...page.keys);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return keys;
}
/* Fin de listAll */

/* Inicio de endpointHash */
async function endpointHash(endpoint) {
  const data = new TextEncoder().encode(endpoint);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 40);
}
/* Fin de endpointHash */

/* Inicio de readIndex */
async function readIndex(env, key) {
  try {
    const raw = await env.SUBSCRIPTIONS.get(key);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
/* Fin de readIndex */

/* Inicio de writeIndex */
async function writeIndex(env, key, values) {
  const unique = [...new Set(values)];
  await env.SUBSCRIPTIONS.put(key, JSON.stringify(unique));
  return unique;
}
/* Fin de writeIndex */

/* Inicio de addToIndex */
async function addToIndex(env, key, value) {
  const idx = await readIndex(env, key);
  if (idx.includes(value)) return idx;
  return writeIndex(env, key, [...idx, value]);
}
/* Fin de addToIndex */

/* Inicio de dropFromIndexes */
async function dropFromIndexes(env, values, keys) {
  const drop = new Set(values);
  for (const key of keys) {
    const idx = await readIndex(env, key);
    const filtered = idx.filter((v) => !drop.has(v));
    if (filtered.length !== idx.length) await writeIndex(env, key, filtered);
  }
}
/* Fin de dropFromIndexes */

/* Inicio de saveSubscription */
async function saveSubscription(env, subscription, eventId) {
  if (!suscripcionValida(subscription)) return null;
  const hash = await endpointHash(subscription.endpoint);
  const name = `sub:${hash}`;
  const limpia = {
    endpoint: subscription.endpoint,
    expirationTime: subscription.expirationTime ?? null,
    keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
  };
  const json = JSON.stringify(limpia);
  const existing = await env.SUBSCRIPTIONS.get(name);
  if (existing !== json) await env.SUBSCRIPTIONS.put(name, json);
  await addToIndex(env, SUB_INDEX, hash);
  if (eventId) await addToIndex(env, subIndexFor(eventId), hash);
  return hash;
}
/* Fin de saveSubscription */

/* Inicio de configurarVapid */
function configurarVapid(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails(
    env.VAPID_SUBJECT || 'mailto:contacto@2dtoday.com.mx',
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );
  return true;
}
/* Fin de configurarVapid */

/* Inicio de enviarAUnaSuscripcion */
async function enviarAUnaSuscripcion(subscription, payload) {
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { ok: true, muerta: false };
  } catch (err) {
    const code = err.statusCode || 0;
    if (code !== 404 && code !== 410) console.error('Push falló:', code, err.message);
    return { ok: false, muerta: code === 404 || code === 410 };
  }
}
/* Fin de enviarAUnaSuscripcion */

/* Inicio de sendToAll */
/* Envía a los suscriptores de UN evento (o a todos si no hay eventId).
   Limpia suscripciones vencidas (404/410) de KV y de los índices. */
async function sendToAll(env, payload, eventId) {
  const indexKey = eventId ? subIndexFor(eventId) : SUB_INDEX;
  const hashes = await readIndex(env, indexKey);
  if (hashes.length === 0) return { sent: 0, removed: 0, target: eventId ?? 'all' };
  const dead = [];
  const missing = [];
  let sent = 0;
  await Promise.all(hashes.map(async (hash) => {
    const raw = await env.SUBSCRIPTIONS.get(`sub:${hash}`);
    if (!raw) { missing.push(hash); return; }
    let subscription;
    try { subscription = JSON.parse(raw); } catch { missing.push(hash); return; }
    const r = await enviarAUnaSuscripcion(subscription, payload);
    if (r.ok) sent++;
    else if (r.muerta) dead.push(hash);
  }));
  if (dead.length) {
    await Promise.all(dead.map((h) => env.SUBSCRIPTIONS.delete(`sub:${h}`)));
  }
  const toDrop = [...dead, ...missing];
  if (toDrop.length) {
    const keys = indexKey === SUB_INDEX ? [SUB_INDEX] : [indexKey, SUB_INDEX];
    await dropFromIndexes(env, toDrop, keys);
  }
  return { sent, removed: dead.length, target: eventId ?? 'all' };
}
/* Fin de sendToAll */

/* Inicio de payloadAviso */
function payloadAviso(record, tipo) {
  const cuando = tipo === 'diaAntes' ? 'Mañana' : 'En 1 hora';
  const sede = [record.venue, record.venue_city].filter(Boolean).join(', ');
  return {
    title: '2DTODAY',
    body: `${cuando}: ${record.title}${sede ? ` · ${sede}` : ''}`,
    icon: 'logo.png',
    badge: 'icon-192.png',
    tag: `evt-${record.id}-${tipo}`,
    url: record.url || '/',
    eventId: record.id,
  };
}
/* Fin de payloadAviso */

/* Inicio de recordatoriosDe */
function recordatoriosDe(fireAt, anteriores, mismoHorario) {
  const previo = (tipo) => (mismoHorario && anteriores?.[tipo]?.sentAt) || null;
  return {
    diaAntes: { at: fireAt - UN_DIA_MS, sentAt: previo('diaAntes') },
    horaAntes: { at: fireAt - UNA_HORA_MS, sentAt: previo('horaAntes') },
  };
}
/* Fin de recordatoriosDe */

/* Inicio de programarEvento */
/* Guarda/actualiza el evento favorito y, si un aviso ya se mandó a
   los demás y este dispositivo se suma tarde, se lo manda a él solo. */
async function programarEvento(env, subscription, event) {
  const id = idSeguro(event.id);
  const when = parseEventDate(event.dateISO ||
    (event.start_date ? `${event.start_date}T${event.start_time || '12:00'}:00` : ''));
  if (!id || !when) return { error: 'Datos del evento no válidos', status: 400 };
  const hash = await saveSubscription(env, subscription, id);
  if (!hash) return { error: 'Suscripción no válida', status: 400 };

  const name = `evt:${id}`;
  let anterior = null;
  try {
    const raw = await env.SUBSCRIPTIONS.get(name);
    if (raw) anterior = JSON.parse(raw);
  } catch { anterior = null; }
  const fireAt = when.getTime();
  const record = {
    id,
    title: textoSeguro(event.title || event.name, 160) || 'Evento',
    dateISO: when.toISOString(),
    fireAt,
    venue: textoSeguro(event.venue || event.venue_name, 160),
    venue_city: textoSeguro(event.venue_city, 80),
    url: urlEventoSegura(env, event.url, id),
    reminders: recordatoriosDe(fireAt, anterior?.reminders, anterior?.fireAt === fireAt),
    updatedAt: Date.now(),
  };
  await env.SUBSCRIPTIONS.put(name, JSON.stringify(record));
  await addToIndex(env, EVT_INDEX, name);

  const ahora = Date.now();
  if (fireAt <= ahora) return { success: true, mode: 'past', id };
  // Alta tardía: aviso ya enviado a los demás, se manda solo a este.
  const yaAvisados = ['diaAntes', 'horaAntes']
    .filter((tipo) => record.reminders[tipo].sentAt && record.reminders[tipo].at <= ahora);
  // Si ya pasaron los dos avisos, solo el más cercano (1 hora antes).
  for (const tipo of yaAvisados.slice(-1)) {
    await enviarAUnaSuscripcion(subscription, payloadAviso(record, tipo));
  }
  return { success: true, mode: 'scheduled', id, fireAt: new Date(fireAt).toISOString(),
    reminders: { diaAntes: new Date(record.reminders.diaAntes.at).toISOString(),
                 horaAntes: new Date(record.reminders.horaAntes.at).toISOString() } };
}
/* Fin de programarEvento */

/* Inicio de leerJsonSeguro */
/* Lee el cuerpo JSON con límite de tamaño (20 KB por defecto; los
   endpoints públicos de la v19 piden límites menores). */
async function leerJsonSeguro(request, maximo = 20000) {
  const declarado = Number(request.headers.get('Content-Length') || 0);
  if (declarado > maximo) return null;
  const texto = await request.text();
  if (!texto || texto.length > maximo) return null;
  try {
    const datos = JSON.parse(texto);
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : null;
  } catch { return null; }
}
/* Fin de leerJsonSeguro */

/* Inicio de textoLimpio */
/* Texto visible seguro: sin caracteres de control, sin < > (nada de
   HTML inyectado), espacios colapsados y recortado al máximo. El
   frontend además debe pintarlo con textContent, nunca innerHTML. */
function textoLimpio(valor, maximo, conservarSaltos = false) {
  if (typeof valor !== 'string') return '';
  let limpio = valor.replace(/[<>]/g, '');
  limpio = conservarSaltos
    ? limpio.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\n{3,}/g, '\n\n')
    : limpio.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ');
  return limpio.trim().slice(0, maximo);
}
/* Fin de textoLimpio */

/* Inicio de nombreVisible */
/* Nombre opcional (máx. 40); sin nombre se muestra «Anónimo». */
function nombreVisible(valor) {
  return textoLimpio(valor, MAX_NOMBRE) || 'Anónimo';
}
/* Fin de nombreVisible */

/* Inicio de estrellasValidas */
/* Estrellas: entero de 1 a 5, sin decimales ni textos. */
function estrellasValidas(valor) {
  return Number.isInteger(valor) && valor >= 1 && valor <= 5 ? valor : null;
}
/* Fin de estrellasValidas */

/* Inicio de fotosValidas */
/* Fotos: solo URLs http/https (sin credenciales incrustadas), máx. 5.
   No hay almacenamiento de archivos: la foto vive donde la suba el
   usuario y aquí solo se guarda su URL. Devuelve null si algo falla. */
function fotosValidas(valor) {
  if (valor === undefined || valor === null) return [];
  if (!Array.isArray(valor) || valor.length > MAX_FOTOS_RESENA) return null;
  const fotos = [];
  for (const foto of valor) {
    if (typeof foto !== 'string' || foto.length > MAX_URL_FOTO) return null;
    let u;
    try { u = new URL(foto.trim()); } catch { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    fotos.push(u.href);
  }
  return fotos;
}
/* Fin de fotosValidas */

/* Inicio de tipoSeguro */
/* Tipo de item (evento, lugar, restaurante, bazar...): slug corto. */
function tipoSeguro(valor) {
  const tipo = textoLimpio(valor, 40).toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(tipo) ? tipo : '';
}
/* Fin de tipoSeguro */

/* Inicio de nuevoId */
/* Id único para reseñas/actividad (crypto.randomUUID en Workers y Node). */
function nuevoId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
/* Fin de nuevoId */

/* Inicio de leerJsonKv */
async function leerJsonKv(env, key, respaldo) {
  try {
    const raw = await env.SUBSCRIPTIONS.get(key);
    return raw ? JSON.parse(raw) : respaldo;
  } catch {
    return respaldo;
  }
}
/* Fin de leerJsonKv */

/* Inicio de registrarActividad */
/* Añade una entrada al feed público (máx. 50, la más reciente primero).
   Solo nombre visible, acción, item y fecha: ningún dato sensible. */
async function registrarActividad(env, { nombre, accion, itemId, itemNombre, tipo }) {
  const entrada = {
    id: nuevoId(),
    nombre: nombreVisible(nombre),
    accion,
    itemId,
    itemNombre: textoLimpio(itemNombre, 160),
    tipo: tipoSeguro(tipo),
    fecha: new Date().toISOString(),
  };
  const feed = await leerJsonKv(env, ACTIVIDAD_KEY, []);
  const lista = Array.isArray(feed) ? feed : [];
  lista.unshift(entrada);
  await env.SUBSCRIPTIONS.put(
    ACTIVIDAD_KEY,
    JSON.stringify(lista.slice(0, MAX_ACTIVIDAD))
  );
  return entrada;
}
/* Fin de registrarActividad */

/* Inicio de limiteExcedido */
/* Rate limit básico por IP (hasheada, nunca se guarda la IP en claro)
   y ruta, ventana de 1 minuto en KV con expiración automática.
   Es una barrera anti-spam sencilla, no un límite exacto: KV es
   eventualmente consistente y escrituras simultáneas pueden colarse. */
async function limiteExcedido(env, request, ruta) {
  const maximo = RATE_LIMIT_POR_MINUTO[ruta];
  if (!maximo) return false;
  const ip = request.headers.get('CF-Connecting-IP') || 'sin-ip';
  const hash = await endpointHash(`${ruta}:${ip}`);
  const ventana = Math.floor(Date.now() / 60000);
  const key = `rl:${hash}:${ventana}`;
  const actual = Number(await env.SUBSCRIPTIONS.get(key)) || 0;
  if (actual >= maximo) return true;
  await env.SUBSCRIPTIONS.put(key, String(actual + 1), { expirationTtl: 120 });
  return false;
}
/* Fin de limiteExcedido */

/* Inicio de manejarResenas */
/* GET  /resenas?itemId=  -> { resenas: [...] } máx. 100, recientes primero.
   POST /resenas { itemId, nombre?, estrellas, texto?, fotos?,
                   itemNombre?, tipo? } -> 201 { resena } y registra
                   actividad «reseno». */
async function manejarResenas(request, env, url, json) {
  if (request.method === 'GET') {
    const itemId = idSeguro(url.searchParams.get('itemId') ?? '');
    if (!itemId) return json({ error: 'Falta itemId válido' }, 400);
    const guardadas = await leerJsonKv(env, resenasKeyFor(itemId), []);
    const resenas = (Array.isArray(guardadas) ? guardadas : [])
      .slice(0, MAX_RESENAS_POR_ITEM);
    return json({ resenas }, 200, { 'Cache-Control': 'no-store' });
  }
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (await limiteExcedido(env, request, '/resenas')) {
    return json({ error: 'Demasiadas reseñas seguidas, espera un minuto' }, 429,
      { 'Retry-After': '60' });
  }
  const body = await leerJsonSeguro(request, 8000);
  if (!body) return json({ error: 'Datos incompletos o demasiado grandes' }, 400);
  const itemId = idSeguro(body.itemId ?? '');
  if (!TIPOS_CALIFICABLES.has(String(body.tipo || ''))) {
    return json({ error: 'Solo se califican negocios de Gastronomía' }, 400);
  }
  const estrellas = estrellasValidas(body.estrellas);
  const fotos = fotosValidas(body.fotos);
  if (!itemId) return json({ error: 'itemId no válido' }, 400);
  if (estrellas === null) return json({ error: 'estrellas debe ser un entero de 1 a 5' }, 400);
  if (fotos === null) return json({ error: 'fotos debe ser una lista de hasta 5 URLs http/https' }, 400);
  if (body.texto !== undefined && typeof body.texto !== 'string') {
    return json({ error: 'texto debe ser texto' }, 400);
  }
  if (body.nombre !== undefined && typeof body.nombre !== 'string') {
    return json({ error: 'nombre debe ser texto' }, 400);
  }
  const resena = {
    id: nuevoId(),
    itemId,
    nombre: nombreVisible(body.nombre),
    estrellas,
    texto: textoLimpio(body.texto, MAX_TEXTO_RESENA, true),
    fotos,
    fecha: new Date().toISOString(),
  };
  const guardadas = await leerJsonKv(env, resenasKeyFor(itemId), []);
  const lista = Array.isArray(guardadas) ? guardadas : [];
  lista.unshift(resena);
  await env.SUBSCRIPTIONS.put(
    resenasKeyFor(itemId),
    JSON.stringify(lista.slice(0, MAX_RESENAS_POR_ITEM))
  );
  await registrarActividad(env, {
    nombre: resena.nombre, accion: 'reseno', itemId,
    itemNombre: body.itemNombre, tipo: body.tipo,
  });
  return json({ resena }, 201, { 'Cache-Control': 'no-store' });
}
/* Fin de manejarResenas */

/* Inicio de manejarCalificaciones */
/* GET  /calificaciones?itemId= -> { promedio, total, suma }.
   POST /calificaciones { itemId, estrellas, nombre?, itemNombre?,
                          tipo:'gastronomia' } -> agregado y actividad
                          «calificó». Solo negocios de Gastronomía;
                          eventos/lugares ya no se califican (v21). */
async function manejarCalificaciones(request, env, url, json) {
  if (request.method === 'GET') {
    const itemId = idSeguro(url.searchParams.get('itemId') ?? '');
    if (!itemId) return json({ error: 'Falta itemId válido' }, 400);
    const agg = await leerJsonKv(env, calificacionKeyFor(itemId), null);
    const total = Number.isInteger(agg?.total) && agg.total > 0 ? agg.total : 0;
    const suma = Number.isInteger(agg?.suma) && agg.suma > 0 ? agg.suma : 0;
    const promedio = total > 0 ? Math.round((suma / total) * 100) / 100 : 0;
    return json({ promedio, total, suma }, 200, { 'Cache-Control': 'no-store' });
  }
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (await limiteExcedido(env, request, '/calificaciones')) {
    return json({ error: 'Demasiadas calificaciones seguidas, espera un minuto' }, 429,
      { 'Retry-After': '60' });
  }
  const body = await leerJsonSeguro(request, 2000);
  if (!body) return json({ error: 'Datos incompletos o demasiado grandes' }, 400);
  const itemId = idSeguro(body.itemId ?? '');
  const estrellas = estrellasValidas(body.estrellas);
  if (!itemId) return json({ error: 'itemId no válido' }, 400);
  if (estrellas === null) return json({ error: 'estrellas debe ser un entero de 1 a 5' }, 400);
  if (body.nombre !== undefined && typeof body.nombre !== 'string') {
    return json({ error: 'nombre debe ser texto' }, 400);
  }
  const agg = await leerJsonKv(env, calificacionKeyFor(itemId), null);
  const total = (Number.isInteger(agg?.total) && agg.total > 0 ? agg.total : 0) + 1;
  const suma = (Number.isInteger(agg?.suma) && agg.suma > 0 ? agg.suma : 0) + estrellas;
  await env.SUBSCRIPTIONS.put(calificacionKeyFor(itemId), JSON.stringify({ total, suma }));
  await registrarActividad(env, {
    nombre: body.nombre, accion: 'calificó', itemId,
    itemNombre: body.itemNombre, tipo: body.tipo,
  });
  const promedio = Math.round((suma / total) * 100) / 100;
  return json({ promedio, total, suma }, 200, { 'Cache-Control': 'no-store' });
}
/* Fin de manejarCalificaciones */

/* Inicio de manejarActividad */
/* GET  /actividad -> { actividad: [...] } máx. 50, recientes primero.
   POST /actividad { nombre?, accion, itemId, itemNombre?, tipo? }
   con accion en va-a-asistir|asistio|reseno. */
async function manejarActividad(request, env, url, json) {
  if (request.method === 'GET') {
    const feed = await leerJsonKv(env, ACTIVIDAD_KEY, []);
    const actividad = (Array.isArray(feed) ? feed : []).slice(0, MAX_ACTIVIDAD);
    return json({ actividad }, 200, { 'Cache-Control': 'no-store' });
  }
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (await limiteExcedido(env, request, '/actividad')) {
    return json({ error: 'Demasiada actividad seguida, espera un minuto' }, 429,
      { 'Retry-After': '60' });
  }
  const body = await leerJsonSeguro(request, 3000);
  if (!body) return json({ error: 'Datos incompletos o demasiado grandes' }, 400);
  const itemId = idSeguro(body.itemId ?? '');
  if (!itemId) return json({ error: 'itemId no válido' }, 400);
  if (!ACCIONES_ACTIVIDAD.has(body.accion)) {
    return json({ error: 'accion debe ser va-a-asistir, asistio o reseno' }, 400);
  }
  if (body.nombre !== undefined && typeof body.nombre !== 'string') {
    return json({ error: 'nombre debe ser texto' }, 400);
  }
  const entrada = await registrarActividad(env, {
    nombre: body.nombre, accion: body.accion, itemId,
    itemNombre: body.itemNombre, tipo: body.tipo,
  });
  return json({ actividad: entrada }, 201, { 'Cache-Control': 'no-store' });
}
/* Fin de manejarActividad */

/* Inicio de fetch del Worker */
export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(env, origin);
    const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
      status,
      headers: {
        ...cors, ...extraHeaders,
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      },
    });
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      if (!origenPermitido(env, origin)) return json({ error: 'Origen no permitido' }, 403);
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname === '/health') return json({ ok: true, ts: Date.now() });
    if (url.pathname === '/vapid-public-key') {
      if (!env.VAPID_PUBLIC_KEY) return json({ error: 'Falta VAPID_PUBLIC_KEY' }, 500);
      return json({ vapidPublicKey: env.VAPID_PUBLIC_KEY });
    }
    // Todo lo demás exige origen permitido (la app de Alan).
    if (!origenPermitido(env, origin)) return json({ error: 'Origen no permitido' }, 403);

    // --- v19: reseñas, calificaciones y actividad pública ---
    // Van ANTES del requisito VAPID: funcionan aunque el secreto de
    // push aún no esté configurado. Mismo CORS y mismo KV.
    if (url.pathname === '/resenas') return manejarResenas(request, env, url, json);
    if (url.pathname === '/calificaciones') return manejarCalificaciones(request, env, url, json);
    if (url.pathname === '/actividad') return manejarActividad(request, env, url, json);

    if (!configurarVapid(env)) {
      return json({ error: 'Faltan claves VAPID: configura VAPID_PRIVATE_KEY como secreto' }, 500);
    }

    // --- POST /admin/rebuild-index (una vez, con ADMIN_TOKEN) ---
    if (url.pathname === '/admin/rebuild-index' && request.method === 'POST') {
      const auth = request.headers.get('Authorization') || '';
      if (!env.ADMIN_TOKEN || auth !== `Bearer ${env.ADMIN_TOKEN}`) {
        return json({ error: 'No autorizado' }, 403);
      }
      try {
        const subKeys = await listAll(env.SUBSCRIPTIONS, 'sub:');
        const evtKeys = await listAll(env.SUBSCRIPTIONS, 'evt:');
        const hashes = [];
        for (const { name } of subKeys) {
          const raw = await env.SUBSCRIPTIONS.get(name);
          if (!raw) continue;
          let sub;
          try { sub = JSON.parse(raw); } catch { continue; }
          if (!sub?.endpoint) continue;
          const hash = await endpointHash(sub.endpoint);
          const newName = `sub:${hash}`;
          if (name !== newName) {
            await env.SUBSCRIPTIONS.put(newName, raw);
            await env.SUBSCRIPTIONS.delete(name);
          }
          hashes.push(hash);
        }
        await writeIndex(env, SUB_INDEX, hashes);
        await writeIndex(env, EVT_INDEX, evtKeys.map((k) => k.name));
        return json({ success: true, subs: hashes.length, evts: evtKeys.length });
      } catch (err) {
        console.error('Error en rebuild-index:', err);
        return json({ error: 'No se pudo reconstruir el índice' }, 500);
      }
    }

    // --- POST /schedule: corazón en un evento ---
    if (url.pathname === '/schedule' && request.method === 'POST') {
      const body = await leerJsonSeguro(request);
      if (!body?.subscription || !body?.event) return json({ error: 'Datos incompletos' }, 400);
      const r = await programarEvento(env, body.subscription, body.event);
      return json(r.error ? { error: r.error } : r, r.status || 200);
    }

    // --- POST /subscribe: compatibilidad con el cliente anterior ---
    if (url.pathname === '/subscribe' && request.method === 'POST') {
      const body = await leerJsonSeguro(request);
      if (!body) return json({ error: 'Datos incompletos' }, 400);
      const subscription = body.subscription || body;
      if (body.event) {
        const r = await programarEvento(env, subscription, body.event);
        return json(r.error ? { error: r.error } : r, r.status || 200);
      }
      const eventId = idSeguro(body.eventId ?? '');
      const hash = await saveSubscription(env, subscription, eventId || null);
      if (!hash) return json({ error: 'Suscripción no válida' }, 400);
      return json({ success: true, eventId: eventId || null });
    }

    // --- POST /unsubscribe: quitar corazón (con eventId) o baja total ---
    if (url.pathname === '/unsubscribe' && request.method === 'POST') {
      const body = await leerJsonSeguro(request);
      const endpoint = textoSeguro(body?.endpoint, 1000);
      if (!endpoint.startsWith('https://')) return json({ error: 'Falta endpoint válido' }, 400);
      const hash = await endpointHash(endpoint);
      const eventId = idSeguro(body.eventId ?? '');
      if (eventId) {
        await dropFromIndexes(env, [hash], [subIndexFor(eventId)]);
        return json({ success: true, scope: 'event', eventId });
      }
      await env.SUBSCRIPTIONS.delete(`sub:${hash}`);
      await dropFromIndexes(env, [hash], [SUB_INDEX]);
      return json({ success: true, scope: 'all' });
    }

    // --- POST /test: prueba SOLO a este dispositivo ---
    if (url.pathname === '/test' && request.method === 'POST') {
      const body = await leerJsonSeguro(request);
      if (!suscripcionValida(body?.subscription)) {
        return json({ error: 'Suscripción no válida' }, 400);
      }
      await saveSubscription(env, body.subscription, null);
      const r = await enviarAUnaSuscripcion(body.subscription, {
        title: '2DTODAY — Prueba',
        body: 'Si ves esto, el push funciona ✅',
        icon: 'logo.png', badge: 'icon-192.png', tag: 'test', url: '/',
      });
      return json({ success: r.ok }, r.ok ? 200 : 502);
    }

    return json({ error: 'Ruta no encontrada' }, 404);
  },
  /* Fin de fetch del Worker */

  /* Inicio de scheduled del Worker */
  /* Cron cada minuto: avisa 1 día antes y 1 hora antes, sin duplicar,
     y limpia eventos ya pasados y suscripciones vencidas. */
  async scheduled(controller, env, ctx) {
    if (!configurarVapid(env)) {
      console.error('Cron: faltan claves VAPID');
      return;
    }
    const now = Date.now();
    const names = await readIndex(env, EVT_INDEX);
    if (names.length === 0) return;
    const keep = [];
    let changed = false;
    for (const name of names) {
      const raw = await env.SUBSCRIPTIONS.get(name);
      if (!raw) { changed = true; continue; }
      let record;
      try { record = JSON.parse(raw); } catch {
        await env.SUBSCRIPTIONS.delete(name);
        changed = true;
        continue;
      }
      // Eventos viejos del formato anterior (sent/fireAt sin reminders).
      if (!record.reminders) {
        record.reminders = recordatoriosDe(record.fireAt, null, false);
        if (record.sent) record.reminders.horaAntes.sentAt = record.sentAt || now;
      }
      if (record.fireAt <= now - UN_DIA_MS) {
        await env.SUBSCRIPTIONS.delete(name);
        await env.SUBSCRIPTIONS.delete(subIndexFor(record.id));
        changed = true;
        continue;
      }
      keep.push(name);
      let recordChanged = false;
      const debidos = ['diaAntes', 'horaAntes'].filter((tipo) => {
        const aviso = record.reminders[tipo];
        return !aviso.sentAt && aviso.at <= now && record.fireAt > now;
      });
      // Si los dos ya vencieron (favorito tardío), solo se manda el de
      // 1 hora antes y el de 1 día antes se marca sin enviar.
      for (const tipo of debidos) {
        if (tipo === debidos[debidos.length - 1]) {
          const result = await sendToAll(env, payloadAviso(record, tipo), record.id);
          console.log('Aviso enviado:', record.id, tipo, result);
        }
        record.reminders[tipo].sentAt = now;
        recordChanged = true;
      }
      if (recordChanged) {
        await env.SUBSCRIPTIONS.put(name, JSON.stringify(record));
      }
    }
    if (changed) await writeIndex(env, EVT_INDEX, keep);
  },
  /* Fin de scheduled del Worker */
};
