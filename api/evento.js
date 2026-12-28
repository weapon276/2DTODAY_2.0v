/* api/evento.js — 2DTODAY v20: UNA función para TODAS las fichas.
   Vercel reescribe /<id>/ -> /api/evento?id=<id>. Lee los JSON de la
   raíz y devuelve HTML completo server-rendered (title, meta, canonical
   www.2dtoday.com.mx/<id>/, OG/Twitter, JSON-LD, contenido editorial).
   Cero carpetas por evento: con 20 mil eventos sigue siendo esta misma
   función y solo cambia el JSON. Id inexistente = 404 real. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  construirIndice, renderDetalle, renderNoEncontrado, relacionadosDe,
  sanitizarId, slugify, texto,
} from "../js/detalle.js";

const ARCHIVOS = {
  eventos: "eventos.json",
  lugares: "lugares.json",
  carreras: "carreras.json",
  bazares: "bazares.json",
  publicidad: "publicidad.json",
  escapadas: "escapadas.json",
  tours: "tour.json", // v27
  rutasComida: "rutas-de-comida.json",
  espacios: "espacios-publicitarios.json",
};

/* Inicio de leerDatos */
async function leerDatos() {
  const datos = {};
  await Promise.all(Object.entries(ARCHIVOS).map(async ([clave, archivo]) => {
    try {
      datos[clave] = JSON.parse(await readFile(path.join(process.cwd(), archivo), "utf8"));
    } catch {
      datos[clave] = clave === "espacios" ? {} : [];
    }
  }));
  return datos;
}
/* Fin de leerDatos */

/* Inicio de buscarInfo */
/* Busca por urlId exacto; acepta también el id crudo del JSON y el slug
   histórico /eventos/<nombre-fecha>/ para no romper enlaces viejos. */
function buscarInfo(indice, idPedido, tipoPedido) {
  const pedido = texto(idPedido);
  if (!pedido) return null;
  const exacta = indice.get(pedido);
  if (exacta && (!tipoPedido || exacta.tipo === tipoPedido)) return exacta;
  if (tipoPedido) {
    for (const info of indice.values()) {
      if (info.tipo === tipoPedido &&
          (String(info.item.id ?? "") === pedido || sanitizarId(info.item.id) === sanitizarId(pedido))) return info;
    }
  }
  if (exacta) return exacta;
  const sanitizado = sanitizarId(pedido);
  if (indice.has(sanitizado)) return indice.get(sanitizado);
  for (const info of indice.values()) {
    if (String(info.item.id ?? "") === pedido) return info;
    const slugHistorico = slugify(`${info.item.name} ${String(info.item.start_date || "").slice(0, 10)}`);
    if (slugHistorico === pedido) return info;
  }
  return null;
}
/* Fin de buscarInfo */

/* Inicio de handler */
export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).send("Solo GET");
  }
  const datos = await leerDatos();
  const { indice } = construirIndice(datos);
  const info = buscarInfo(indice, req.query?.id, req.query?.tipo);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (!info) {
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
    return res.status(404).send(renderNoEncontrado("/"));
  }
  /* Caché de borde: la ficha se sirve rápido y se refresca sola cuando
     el JSON cambia (revalidación en segundo plano). */
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  res.setHeader("CDN-Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  const html = renderDetalle(info, {
    raiz: "/",
    enlaceDetalle: (urlId) => `/${urlId}/`,
    espacios: datos.espacios,
    relacionados: relacionadosDe(info, indice),
  });
  return res.status(200).send(req.method === "HEAD" ? "" : html);
}
/* Fin de handler */
