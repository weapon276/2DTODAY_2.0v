/* tours.js — 2DTODAY v27: tours de tour.json (gratis o pagados).
   Estructura fácil y sencilla: un registro por tour en tour.json.
   price: 0 o "gratis" = Gratis; un monto (350 o "$350 MXN") = pagado;
   "" = precio sin publicar. Sin datos falsos: tour.json arranca en []. */

/* Inicio de normalizarTextoTour */
function normalizarTextoTour(valor) {
  return String(valor ?? "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").trim();
}
/* Fin de normalizarTextoTour */

/* Inicio de esTourActivo */
/* Se muestra si está activo y no es la plantilla de formato. */
export function esTourActivo(item) {
  return !!item && item.active !== false && item.is_template !== true && !item._plantilla;
}
/* Fin de esTourActivo */

/* Inicio de precioTourValor */
/* Valor numérico del precio, o null si no está publicado.
   0 / "0" / "gratis" / "entrada libre" -> 0. "$350 MXN" -> 350. */
export function precioTourValor(item) {
  const precio = item?.price;
  if (precio === 0) return 0;
  if (precio === null || precio === undefined) return null;
  const texto = normalizarTextoTour(precio);
  if (!texto) return null;
  if (/^(gratis|gratuito|gratuita|entrada libre|sin costo)$/.test(texto)) return 0;
  const numero = Number(texto.replace(/[^0-9.,-]/g, "").replace(/,/g, ""));
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}
/* Fin de precioTourValor */

/* Inicio de esTourGratis */
export function esTourGratis(item) {
  return precioTourValor(item) === 0;
}
/* Fin de esTourGratis */

/* Inicio de etiquetaPrecioTour */
/* Letrero listo para tarjeta, panel, detalle y ficha:
   "Gratis", "$350 MXN" o el texto publicado; sin precio, el respaldo. */
export function etiquetaPrecioTour(item, respaldo = "Precio sin publicar") {
  const valor = precioTourValor(item);
  if (valor === 0) return "Gratis";
  if (valor !== null) return `$${valor.toLocaleString("es-MX")} MXN`;
  const texto = String(item?.price ?? "").trim();
  return texto || respaldo;
}
/* Fin de etiquetaPrecioTour */

/* Inicio de diasTour */
/* Días en que sale el tour: lista ["sábado","domingo"] o texto
   "sábado y domingo". Devuelve nombres normalizados sin acentos. */
export function diasTour(item) {
  const crudos = Array.isArray(item?.days) ? item.days
    : String(item?.days ?? "").split(/[,/y]+/);
  return crudos.map(normalizarTextoTour).filter(Boolean);
}
/* Fin de diasTour */

/* Inicio de tourCaeEnFechas */
/* True si el tour sale en alguna de las fechas (Date) dadas.
   Sin días publicados no se promete para un día concreto: solo
   entra cuando no se pide fecha (fechas vacío). */
export function tourCaeEnFechas(item, fechas) {
  const dias = diasTour(item);
  if (!dias.length) return !fechas?.length;
  if (!fechas?.length) return true;
  const nombres = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
  return fechas.some((f) => dias.includes(nombres[f.getDay()]));
}
/* Fin de tourCaeEnFechas */
