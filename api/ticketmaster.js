// api/ticketmaster.js — Vercel Function (serverless, sin VPS)
// La clave de Ticketmaster NUNCA va en el frontend ni en GitHub.
// En Vercel: Settings → Environment Variables → TICKETMASTER_KEY.
// El frontend llama a /api/ticketmaster?lat=..&lon=.. y recibe solo eventos.
// La respuesta de Ticketmaster no contiene la clave: es seguro reenviarla.
//
// Cambios v2.0: solo GET, CORS limitado a los dominios de 2DTODAY,
// validación numérica de lat/lon/radius (evita inyectar texto en la URL),
// límite de tamaño de respuesta y timeout de 8 s para no colgar la Function.

const ALLOWED_ORIGINS = new Set([
  "https://www.2dtoday.com.mx",
  "https://2dtoday.com.mx",
]);

/* Inicio de numero */
function numero(query, nombre, porDefecto, min, max) {
  const valor = Number(query[nombre]);
  if (!Number.isFinite(valor) || valor < min || valor > max) return porDefecto;
  return valor;
}
/* Fin de numero */

export default async function handler(req, res) {
  const origin = req.headers?.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Solo GET" });
  }

  const key = process.env.TICKETMASTER_KEY;
  if (!key) {
    return res.status(500).json({ error: "TICKETMASTER_KEY no configurada en Vercel" });
  }

  // Coordenadas de Guadalajara por defecto; radio en km, máximo 200.
  const lat = numero(req.query, "lat", 20.6767, -90, 90);
  const lon = numero(req.query, "lon", -103.3475, -180, 180);
  const radius = numero(req.query, "radius", 50, 1, 200);
  const size = numero(req.query, "size", 50, 1, 200);

  const url =
    `https://app.ticketmaster.com/discovery/v2/events.json` +
    `?apikey=${encodeURIComponent(key)}` +
    `&latlong=${encodeURIComponent(lat + "," + lon)}` +
    `&radius=${encodeURIComponent(radius)}&unit=km` +
    `&size=${encodeURIComponent(size)}&sort=date,asc`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(url, { signal: controller.signal });
    if (!r.ok) {
      return res.status(r.status).json({ error: "Ticketmaster respondió " + r.status });
    }
    const data = await r.json();
    // Devuelve solo lo que el frontend necesita; nunca la clave.
    return res.status(200).json(data);
  } catch (e) {
    if (e.name === "AbortError") {
      return res.status(504).json({ error: "Ticketmaster tardó demasiado" });
    }
    return res.status(502).json({ error: "No se pudo contactar a Ticketmaster: " + e.message });
  } finally {
    clearTimeout(timeout);
  }
}
