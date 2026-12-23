/* hoteles.js — 2DTODAY v24: recomendación de hoteles PENDIENTE.
   Alan pidió dejarla agregada pero comentada/desactivada para
   activarla cuando quiera. Por eso:
   - HOTELES_ENABLED = false: este módulo NO carga hoteles.json,
     NO pinta UI y NO tiene efectos al importarse.
   - hoteles.json va vacío ([]) y hoteles.plantilla.json trae el
     formato de cada ficha. Sin datos inventados.
   - NO está conectado a index.html ni a js/app.js todavía.

   PARA ACTIVARLA (integración posterior, cuando Alan lo pida):
   1. Llenar hoteles.json con hoteles reales (ver plantilla).
   2. Cambiar HOTELES_ENABLED a true en este archivo.
   3. Importar y llamar desde donde se quiera mostrar, p. ej.:
      // import { pintarRecomendacionHoteles } from "./js/hoteles.js";
      // pintarRecomendacionHoteles(document.querySelector("#hoteles"),
      //   { latitud: 20.6597, longitud: -103.3496, limite: 3 });
   La ruta de datos se resuelve desde este módulo (../hoteles.json),
   así funciona igual en Laragon (/2d2.0/), GitHub Pages (/cintia/)
   y Vercel (raíz), siempre con rutas relativas. */

/* Interruptor único de la función: false = apagada por completo. */
export const HOTELES_ENABLED = false;

/* Inicio de escaparHtmlHoteles */
function escaparHtmlHoteles(valor) {
  return String(valor ?? "").replace(/[&<>\"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
/* Fin de escaparHtmlHoteles */

/* Inicio de coordenadasValidasHoteles */
/* "" no es coordenada (+"" === 0): sin coordenadas reales no hay
   pin ni cercanía, nunca un hotel en 0,0. */
function coordenadasValidasHoteles(latitud, longitud) {
  const textoLat = String(latitud ?? "").trim();
  const textoLng = String(longitud ?? "").trim();
  if (!textoLat || !textoLng) return null;
  const lat = Number(textoLat);
  const lng = Number(textoLng);
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? { lat, lng } : null;
}
/* Fin de coordenadasValidasHoteles */

/* Inicio de distanciaKmHoteles */
/* Distancia aproximada (haversine) para ordenar por cercanía. */
function distanciaKmHoteles(desde, hasta) {
  const rad = (grados) => (grados * Math.PI) / 180;
  const dLat = rad(hasta.lat - desde.lat);
  const dLng = rad(hasta.lng - desde.lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(desde.lat)) * Math.cos(rad(hasta.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
/* Fin de distanciaKmHoteles */

/* Inicio de cargarHoteles */
/* Con HOTELES_ENABLED = false devuelve [] SIN hacer fetch.
   Si algún día se activa, carga ../hoteles.json relativo a este
   módulo (subruta real de Laragon/GitHub y raíz de Vercel). */
export async function cargarHoteles() {
  if (!HOTELES_ENABLED) return [];
  try {
    const url = new URL("../hoteles.json", import.meta.url);
    const respuesta = await fetch(url, { cache: "no-store" });
    if (!respuesta.ok) return [];
    const datos = await respuesta.json();
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}
/* Fin de cargarHoteles */

/* Inicio de recomendarHoteles */
/* Función de recomendación (desactivada mientras el interruptor
   siga en false: devuelve [] sin tocar red ni DOM). Al activarla:
   toma los hoteles con nombre y coordenadas reales, los ordena
   por cercanía a { latitud, longitud } si se dan, y devuelve
   hasta `limite` fichas con su distancia_km. `hoteles` permite
   pasar la lista ya cargada; si no, la carga de hoteles.json. */
export async function recomendarHoteles(opciones = {}) {
  if (!HOTELES_ENABLED) return [];
  const lista = Array.isArray(opciones.hoteles)
    ? opciones.hoteles : await cargarHoteles();
  const limite = Math.max(1, Number(opciones.limite) || 3);
  const origen = coordenadasValidasHoteles(opciones.latitud, opciones.longitud);
  return lista
    .filter((hotel) => hotel && String(hotel.name ?? "").trim() &&
      coordenadasValidasHoteles(hotel.latitude, hotel.longitude))
    .map((hotel) => {
      const coords = coordenadasValidasHoteles(hotel.latitude, hotel.longitude);
      return {
        ...hotel,
        distancia_km: origen
          ? Math.round(distanciaKmHoteles(origen, coords) * 10) / 10 : null,
      };
    })
    .sort((a, b) => (a.distancia_km ?? Infinity) - (b.distancia_km ?? Infinity))
    .slice(0, limite);
}
/* Fin de recomendarHoteles */

/* Inicio de tarjetaHotelHtml */
/* Tarjeta mínima con la identidad 2DTODAY (#1D6A5E, #F5B027,
   #E91E63, #2979FF, fondo #FDFBF7, Plus Jakarta Sans heredada de
   la página). Solo se usa si la función se activa algún día. */
function tarjetaHotelHtml(hotel) {
  const nombre = escaparHtmlHoteles(hotel.name);
  const ciudad = escaparHtmlHoteles(hotel.venue_city);
  const estrellas = Number(hotel.estrellas);
  const chipEstrellas = Number.isFinite(estrellas) && estrellas > 0
    ? `<span style="background:#F5B027;color:#18181B;font-weight:700;font-size:.8rem;padding:3px 10px;border-radius:999px">${"★".repeat(Math.min(5, Math.round(estrellas)))}</span> ` : "";
  const precio = String(hotel.precio_desde ?? "").trim()
    ? `<p style="margin:0;font-weight:800;color:#1D6A5E">Desde ${escaparHtmlHoteles(hotel.precio_desde)}</p>` : "";
  const distancia = Number.isFinite(hotel.distancia_km)
    ? `<p style="margin:0;color:#57534e;font-size:.92rem">A ${hotel.distancia_km} km de tu plan</p>` : "";
  const enlace = /^https?:\/\//i.test(String(hotel.url ?? ""))
    ? `<p style="margin:0"><a href="${escaparHtmlHoteles(hotel.url)}" rel="noopener" style="color:#E91E63;font-weight:800;text-decoration:none">Ver hotel →</a></p>` : "";
  const imagen = /^https?:\/\//i.test(String(hotel.image_url ?? "")) &&
    !/instagram|cdninstagram|fbcdn\.net/i.test(String(hotel.image_url))
    ? `<img src="${escaparHtmlHoteles(hotel.image_url)}" alt="${nombre}" loading="lazy" decoding="async" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block">` : "";
  return `<article style="background:#FDFBF7;border:1px solid #eee5d3;border-radius:16px;overflow:hidden;font-family:'Plus Jakarta Sans',system-ui,sans-serif">
${imagen}
<div style="padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px">
<p style="margin:0">${chipEstrellas}<span style="background:#1D6A5E;color:#fff;font-weight:700;font-size:.8rem;padding:3px 10px;border-radius:999px">Hotel</span></p>
<h3 style="margin:0;font-size:1.05rem;line-height:1.35;color:#18181B">${nombre}</h3>
${ciudad ? `<p style="margin:0;color:#57534e;font-size:.92rem">${ciudad}, Jalisco</p>` : ""}
${distancia}${precio}${enlace}
</div>
</article>`;
}
/* Fin de tarjetaHotelHtml */

/* Inicio de pintarRecomendacionHoteles */
/* Pinta la recomendación en `contenedor` SOLO si la función está
   activada y hay hoteles reales; en caso contrario no toca el DOM
   y devuelve false (sin UI visible, sin mensajes). */
export async function pintarRecomendacionHoteles(contenedor, opciones = {}) {
  if (!HOTELES_ENABLED || !contenedor) return false;
  const recomendados = await recomendarHoteles(opciones);
  if (!recomendados.length) return false;
  contenedor.innerHTML =
    `<h2 style="color:#1D6A5E;font-family:'Plus Jakarta Sans',system-ui,sans-serif">Dónde dormir cerca de tu plan</h2>` +
    recomendados.map(tarjetaHotelHtml).join("\n");
  return true;
}
/* Fin de pintarRecomendacionHoteles */
