/* detalle.js — 2DTODAY v20: UNA sola plantilla de detalle, escalable.
   Antes (v19) había una carpeta por evento/lugar en la raíz: con 20 mil
   eventos serían 20 mil carpetas. Ahora:
   - Vercel: api/evento.js importa este módulo y renderiza en servidor
     www.2dtoday.com.mx/<id>/ leyendo los JSON (Google/AdSense ven HTML
     completo sin ningún archivo por evento).
   - Laragon/GitHub Pages: evento/index.html importa este mismo módulo y
     pinta evento/?id=<id> en el navegador, dentro de la subruta real.
   Agregar eventos = editar el JSON. Nada más. */

import { htmlAmenidades } from "./amenidades.js"; // v25: qué tiene el lugar
import { catOf, iconoPinCategoriaHTML } from "./categorias.js"; // v26: mismo icono del pin en la ficha
import { etiquetaPrecioTour, precioTourValor, diasTour } from "./tours.js"; // v27: tour.json gratis/pagado

export const BASE_CANONICA = "https://www.2dtoday.com.mx";

/* Ids que chocan con carpetas/archivos fijos de la app: llevan prefijo.
   "cuenta" se queda reservado aunque la sección Mi cuenta se eliminó
   (v24): ningún evento debe reutilizar esa URL histórica. Sin enlace
   visible a cuenta en ninguna ficha, cabecera ni pie. */
export const RESERVADOS = new Set([
  "hoy", "fin-de-semana", "conciertos", "bazares", "perfectday", "evento",
  "eventos", "lugares", "api", "legal", "acerca-de", "contacto",
  "aviso-de-privacidad", "terminos-y-condiciones", "aviso-legal",
  "politica-de-cookies", "index", "manifest", "sw", "robots", "sitemap",
  "ads", "carreras", "publicidad", "escapadas", "rutas-de-comida", "tour", "tours",
  "gastronomia", "cuenta", "hoteles", "js", "styles", "scripts", "cloudflare", "data",
  "public", "logo", "icon-192", "icon-512", "vercel", "package", "server",
  "iniciar", "readme", "resumen-v2",
]);

/* Inicio de esc */
export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
/* Fin de esc */

/* Inicio de texto */
export function texto(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
/* Fin de texto */

/* Inicio de truncar */
function truncar(valor, maximo = 150) {
  const t = texto(valor);
  if (t.length <= maximo) return t;
  const corte = t.slice(0, maximo).replace(/\s+\S*$/, "");
  return (corte || t.slice(0, maximo)).replace(/[.,;:]$/, "") + "…";
}
/* Fin de truncar */

/* Inicio de sanitizarId */
export function sanitizarId(valor) {
  const s = String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "") || "evento";
  return RESERVADOS.has(s.toLowerCase()) ? `evento-${s}` : s;
}
/* Fin de sanitizarId */

/* Inicio de slugify */
export function slugify(valor) {
  const t = texto(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return t || "lugar";
}
/* Fin de slugify */

/* Inicio de urlSegura */
function urlSegura(valor) {
  const u = texto(valor);
  return /^https?:\/\//i.test(u) ? u : "";
}
/* Fin de urlSegura */

/* Inicio de imagenSegura */
function imagenSegura(valor) {
  const u = urlSegura(valor);
  if (!u || /instagram|cdninstagram|fbcdn\.net/i.test(u)) return "";
  return u;
}
/* Fin de imagenSegura */

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/* Inicio de fechaEs */
function fechaEs(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || ""));
  if (!m) return "";
  const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (Number.isNaN(f.getTime())) return "";
  return `${DIAS[f.getUTCDay()]} ${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}`;
}
/* Fin de fechaEs */

/* Inicio de horaValida */
function horaValida(valor) {
  const h = texto(valor);
  return /^\d{2}:\d{2}$/.test(h) && h !== "00:00" ? h : "";
}
/* Fin de horaValida */

/* Inicio de construirIndice */
/* Asigna UN urlId único por ficha entre TODAS las colecciones, en el
   mismo orden histórico de la v19 para que ningún link ya compartido
   cambie: eventos (fecha/hora/nombre, duplicados con sufijo de fecha),
   lugares (slug del nombre), carreras, bazares, publicidad, escapadas
   y rutas de comida (id sanitizado). Devuelve { indice, porObjeto }. */
export function construirIndice(datos = {}) {
  const indice = new Map();
  const porObjeto = new Map();
  const usados = new Set();
  /* Inicio de registrar */
  const registrar = (item, tipo, etiqueta, base, sufijoDuplicado = "") => {
    if (!item || !texto(item.name)) return;
    let urlId = base;
    if (usados.has(urlId) && sufijoDuplicado) urlId = `${base}-${sufijoDuplicado}`;
    let n = 2;
    while (usados.has(urlId)) urlId = `${base}-${sufijoDuplicado ? sufijoDuplicado + "-" : ""}${n++}`;
    usados.add(urlId);
    const info = { item, tipo, etiqueta, urlId };
    indice.set(urlId, info);
    porObjeto.set(item, info);
  };
  /* Fin de registrar */
  const eventos = Array.isArray(datos.eventos) ? datos.eventos : [];
  const conFecha = eventos.filter((e) => e && texto(e.name) && /^\d{4}-\d{2}-\d{2}/.test(String(e.start_date || "")))
    .slice().sort((a, b) => (`${a.start_date}${a.start_time || ""}${a.name}`)
      .localeCompare(`${b.start_date}${b.start_time || ""}${b.name}`));
  for (const e of conFecha) registrar(e, "evento", "Página del evento", sanitizarId(e.id), String(e.start_date).slice(0, 10));
  for (const e of eventos) if (!porObjeto.has(e)) registrar(e, "evento", "Página del evento", sanitizarId(e?.id));
  for (const l of datos.lugares || []) registrar(l, "lugar", "Página del lugar", slugify(l?.name));
  for (const c of datos.carreras || []) registrar(c, "carrera", "Página de la carrera", sanitizarId(c?.id));
  for (const b of datos.bazares || []) registrar(b, "bazar", "Página del bazar", sanitizarId(b?.id));
  for (const p of datos.publicidad || []) registrar(p, "publicidad", "Página del anuncio", sanitizarId(p?.id));
  for (const e of datos.escapadas || []) registrar(e, "escapada", "Página de la escapada", sanitizarId(e?.id));
  for (const r of datos.rutasComida || datos["rutas-de-comida"] || []) registrar(r, "ruta", "Página de la ruta", sanitizarId(r?.id));
  // v27: tours al final, para no mover ningún urlId ya compartido.
  for (const t of datos.tours || datos.tour || []) registrar(t, "tour", "Página del tour", sanitizarId(t?.id));
  return { indice, porObjeto };
}
/* Fin de construirIndice */

/* Inicio de iconoHTMLDe (v26) */
/* Único render del icono de categoría en la ficha: el MISMO círculo
   del pin del mapa (color de la categoría, glifo blanco u oscuro si
   el color es claro, SVG propio en Boliches). Antes era el glifo
   pálido suelto y en Cines Alternativos (#fffaaa) se perdía. La
   categoría sale de js/categorias.js; si el registro trae su propio
   color, manda ese, como en el pin. */
function iconoHTMLDe(item) {
  const cat = { ...catOf(texto(item.category).toLowerCase() || "events") };
  if (/^#[0-9a-f]{6}$/i.test(texto(item.color))) cat.color = texto(item.color);
  return iconoPinCategoriaHTML(cat);
}
/* Fin de iconoHTMLDe (v26) */

const AUDIENCIA = { adults: "Adultos", teens: "Adolescentes", kids: "Niñas y niños", bebes: "Bebés" };
const ACCESIBILIDAD = {
  wheelchair: "Acceso para silla de ruedas", pet: "Se aceptan mascotas",
  smokeFree: "Espacio libre de humo",
};

/* Inicio de etiquetas */
function etiquetas(valor, mapa) {
  if (Array.isArray(valor)) return valor.map(texto).filter(Boolean);
  if (valor && typeof valor === "object")
    return Object.entries(valor).filter(([, v]) => v).map(([k]) => mapa[k] || k);
  return [];
}
/* Fin de etiquetas */

/* Inicio de bloqueEstrellas */
/* v21: estrellas solo en Gastronomía/negocios/rutas de comida.
   Eventos, museos y lugares ya no se califican. */
function bloqueEstrellas(item) {
  const esGastronomia = item._esRutaComida || item._rutaId ||
    ["ruta-de-comida", "rutas_comida", "gastronomia", "negocio", "restaurante"]
      .includes(texto(item.category).toLowerCase()) ||
    texto(item.tipo).toLowerCase() === "negocio";
  if (!esGastronomia) return "";
  const rating = Number(item.rating);
  const conteo = texto(item.reviews_count);
  if (Number.isFinite(rating) && rating > 0) {
    const llenas = Math.max(0, Math.min(5, Math.round(rating)));
    const txt = `${rating} de 5${conteo ? ` · ${conteo} reseña(s)` : ""}`;
    return `<p class="estrellas" aria-label="Calificación ${esc(txt)}">${"★".repeat(llenas)}${"☆".repeat(5 - llenas)} <span>${esc(txt)}</span></p>`;
  }
  return `<p class="estrellas sin-datos" aria-label="Sin reseñas todavía">☆☆☆☆☆ <span>Sin reseñas todavía</span></p>`;
}
/* Fin de bloqueEstrellas */

/* Inicio de bloqueAmenidades */
/* v25: "Qué tiene" solo en lugares con amenidades en su JSON; lo sin
   publicar se dice así, nunca como que no tiene. */
function bloqueAmenidades(item) {
  const html = htmlAmenidades(item, esc, "material-symbols-rounded");
  return html ? `<h2>Qué tiene</h2>${html}` : "";
}
/* Fin de bloqueAmenidades */

/* Inicio de bloqueNegocio */
function bloqueNegocio(item) {
  const filas = [];
  const dias = Array.isArray(item.dias) ? item.dias.map(texto).filter(Boolean) : [];
  if (dias.length) filas.push(["Días", dias.join(", ")]);
  if (texto(item.horario)) filas.push(["Horario", texto(item.horario)]);
  const nombresDia = { mon: "Lunes", tue: "Martes", wed: "Miércoles", thu: "Jueves", fri: "Viernes", sat: "Sábado", sun: "Domingo", lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", sabado: "Sábado", domingo: "Domingo" };
  if (item.hours && typeof item.hours === "object") {
    for (const [clave, valor] of Object.entries(item.hours)) {
      const v = valor && typeof valor === "object" && valor.open && valor.close
        ? `${valor.open}-${valor.close}` : texto(valor);
      if (v) filas.push([nombresDia[clave] || clave, v]);
    }
  }
  if (texto(item.contact)) filas.push(["Contacto", texto(item.contact)]);
  const telefono = texto(item.telefono || item.phone);
  if (telefono) filas.push(["Teléfono", `<a href="tel:${esc(telefono.replace(/[^+0-9]/g, ""))}">${esc(telefono)}</a>`, true]);
  const whatsapp = texto(item.whatsapp);
  if (whatsapp) {
    let digitos = whatsapp.replace(/\D/g, "");
    if (digitos.length === 10) digitos = "52" + digitos;
    if (digitos) filas.push(["WhatsApp", `<a href="https://wa.me/${digitos}" rel="noopener">${esc(whatsapp)}</a>`, true]);
  }
  const web = urlSegura(item.web || item.website);
  if (web) filas.push(["Sitio web", `<a href="${esc(web)}" rel="noopener">${esc(web)}</a>`, true]);
  const redes = item.redes && typeof item.redes === "object" ? item.redes : {};
  for (const red of ["instagram", "facebook", "tiktok"]) {
    const valor = texto(redes[red]);
    if (!valor) continue;
    const enlace = urlSegura(valor) || {
      instagram: `https://www.instagram.com/${valor.replace(/^@/, "")}/`,
      facebook: `https://www.facebook.com/${valor.replace(/^@/, "")}`,
      tiktok: `https://www.tiktok.com/@${valor.replace(/^@/, "")}`,
    }[red];
    filas.push([red[0].toUpperCase() + red.slice(1), `<a href="${esc(enlace)}" rel="noopener">${esc(valor)}</a>`, true]);
  }
  if (!filas.length) return "";
  const dl = filas.map(([k, v, crudo]) => `<dt>${esc(k)}</dt><dd>${crudo ? v : esc(v)}</dd>`).join("");
  return `<h2>Horarios y contacto</h2><dl class="datos">${dl}</dl>`;
}
/* Fin de bloqueNegocio */

/* Inicio de bloqueEspacioPropio */
function bloqueEspacioPropio(espacios, raiz) {
  const slots = Array.isArray(espacios?.slots) ? espacios.slots : [];
  const slot = slots.find((s) => s && s.id === "detalle-evento") || {};
  if (slot && slot.activo === false) return "";
  const formato = texto(slot.formato) || "300x250";
  const imagen = imagenSegura(slot.imagen);
  if (slot.vendido && imagen) {
    const img = `<img src="${esc(imagen)}" alt="${esc(texto(slot.titulo || slot.anunciante))}" loading="lazy">`;
    const enlace = urlSegura(slot.url);
    return `<aside class="slot-propio" aria-label="Publicidad"><span class="ad-etiqueta">Publicidad</span>${enlace ? `<a href="${esc(enlace)}" rel="noopener sponsored">${img}</a>` : img}</aside>`;
  }
  return `<aside class="slot-propio" aria-label="Publicidad"><span class="ad-etiqueta">Publicidad · ${esc(formato)}</span>${esc(texto(slot.texto) || "Espacio publicitario disponible")}</aside>`;
}
/* Fin de bloqueEspacioPropio */

/* Inicio de bloqueAdSense */
/* AdSense: el pub-ID no está confirmado por Alan; el script va comentado
   con TODO-PUB-ID y solo en páginas con contenido editorial (esta). */
function bloqueAdSense() {
  return `<!-- TODO-PUB-ID: al confirmar Alan su pub-ID de AdSense, descomentar
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
-->
<aside class="ad-slot" aria-label="Publicidad"><span class="ad-etiqueta">Publicidad</span>Espacio publicitario de 2DTODAY</aside>`;
}
/* Fin de bloqueAdSense */

/* Inicio de cssDetalle */
export function cssDetalle() {
  return `:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;background:#FDFBF7;color:#18181B;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.6}
a{color:#1D6A5E}
header{background:#FDFBF7;color:#18181B;padding:10px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;border-bottom:1px solid #eee5d3;position:sticky;top:0;z-index:10}
header .marca{color:#18181B;text-decoration:none;font-weight:800;font-size:1.15rem;display:flex;align-items:center;gap:10px;margin-right:auto}
header .marca img{width:42px;height:42px;border-radius:10px;object-fit:cover}
header .marca small{display:block;font-size:.72rem;font-weight:600;color:#57534e}
header nav{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}
header nav a{color:#18181B;text-decoration:none;font-size:.95rem;font-weight:600}
header nav a:hover{color:#E91E63}
header nav a.destacado{background:#E91E63;color:#fff;border-radius:999px;padding:5px 14px}
main{max-width:760px;margin:0 auto;padding:24px 20px 48px}
main.ancho{max-width:1120px}
h1{font-size:1.7rem;line-height:1.25;margin:.4em 0}h2{color:#1D6A5E;margin-top:1.6em}
.chip{display:inline-block;background:#F5B027;color:#18181B;font-weight:700;font-size:.8rem;padding:3px 10px;border-radius:999px}
.chip.horario{background:#1D6A5E;color:#fff}.chip.demo{background:#18181B;color:#F5B027}
.icono-cat{font-size:1.05rem;vertical-align:-3px}.icono-svg{display:inline-grid;place-items:center;line-height:0}.icono-svg svg{width:1em;height:1em;display:block;fill:currentColor}
.cat-pin-icono{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;border:2px solid #fff;box-shadow:0 2px 8px rgba(24,24,27,.28);vertical-align:-11px;flex:0 0 auto}.cat-pin-icono .ms{font-family:'Material Symbols Rounded';font-size:19px;line-height:1}.cat-pin-icono .icono-svg{font-size:19px}
.amenidad-chip .icono-svg{font-size:16px}.amenidad-chip .material-symbols-rounded{font-size:16px}
.tarjetas{display:grid;gap:18px;margin:18px 0;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.card{background:#fff;border:1px solid #eee5d3;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 2px 10px rgba(24,24,27,.05)}
.card-media{position:relative;aspect-ratio:16/9;background:linear-gradient(135deg,#1D6A5E,#10B981)}
.card-media img{width:100%;height:100%;object-fit:cover;display:block}
.card-media .placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-weight:800;gap:2px}
.card-media .placeholder .material-symbols-rounded{font-size:2.2rem}.card-media .placeholder .cat-pin-icono{width:56px;height:56px}.card-media .placeholder .cat-pin-icono .ms{font-size:30px}
.card-media .chip.horario{position:absolute;left:10px;bottom:10px}
.card-cuerpo{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
.card h3{margin:0;font-size:1.05rem;line-height:1.35}.card h3 a{text-decoration:none;color:#18181B}
.card p{margin:0}.card ul.datos-lista{margin:0;padding:0;list-style:none;color:#57534e;font-size:.92rem}
.card .precio{font-weight:800;color:#1D6A5E;margin-top:auto}
.card .ver-mas{font-weight:800;color:#E91E63;text-decoration:none}
.meta{color:#57534e;font-size:.92rem}
.boton{display:inline-block;background:#1D6A5E;color:#fff!important;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:999px;margin-top:10px}
.boton.secundario{background:#F5B027;color:#18181B!important}
img.portada{width:100%;border-radius:14px;margin:12px 0}
footer{border-top:1px solid #eee5d3;padding:20px;text-align:center;font-size:.88rem;color:#57534e}
footer a{margin:0 8px}
dl.datos{display:grid;grid-template-columns:auto 1fr;gap:4px 14px}
dl.datos dt{font-weight:700;color:#1D6A5E}dl.datos dd{margin:0}
.ad-slot,.slot-propio{border:1px dashed #d6c9a8;border-radius:14px;padding:18px;text-align:center;color:#8a7d5c;font-size:.85rem;margin:22px 0}
.ad-slot .ad-etiqueta,.slot-propio .ad-etiqueta{display:block;text-transform:uppercase;letter-spacing:.12em;font-size:.7rem;font-weight:700;color:#E91E63;margin-bottom:6px}
.slot-propio img{max-width:100%;height:auto}
.anunciate{margin:14px 0;padding:12px 16px;border-radius:14px;background:#fff7e6;border:1px solid #F5B027;text-align:center}
.slot-propio .anunciate{border:0;background:transparent;margin:6px 0 0;padding:0}
.estrellas{color:#F5B027;font-size:1.15rem;letter-spacing:.08em}
.estrellas span{color:#57534e;font-size:.9rem;letter-spacing:0}
.estrellas.sin-datos{color:#d6c9a8}
.amenidades-chips{display:flex;flex-wrap:wrap;gap:8px}.amenidad-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-weight:700;font-size:.88rem;border:1px solid #d6c9a8;background:#fff;color:#57534e}.amenidad-chip.tiene{background:#E6F2F0;border-color:#1D6A5E;color:#145247}.amenidad-chip.no-tiene{opacity:.65;text-decoration:line-through}.amenidad-chip small{font-weight:600;opacity:.75}.amenidad-cuota{font-weight:700;color:#145247}
@media(max-width:560px){header{padding:8px 14px}header nav{gap:4px 12px;font-size:.9rem}main{padding:18px 14px 40px}}`;
}
/* Fin de cssDetalle */

/* Inicio de cabeceraHtml */
export function cabeceraHtml(raiz) {
  return `<header>
  <a class="marca" href="${raiz || "./"}"><img src="${raiz}logo.png" alt="2DTODAY" width="42" height="42"><span>2DTODAY<small>Eventos en Guadalajara</small></span></a>
  <nav>
    <a href="${raiz}hoy/">Hoy</a>
    <a href="${raiz}fin-de-semana/">Fin de semana</a>
    <a href="${raiz}conciertos/">Conciertos</a>
    <a href="${raiz}bazares/">Bazares</a>
    <a class="destacado" href="${raiz}perfectday/">Perfect Day</a>
    <a href="${raiz}gastronomia/">Gastronomía</a>
  </nav>
</header>`;
}
/* Fin de cabeceraHtml */

/* Inicio de pieHtml */
export function pieHtml(raiz) {
  return `<footer>
  <a href="${raiz || "./"}">Mapa de eventos</a>
  <a href="${raiz}legal/acerca-de.html">Acerca de</a>
  <a href="${raiz}legal/contacto.html">Contacto</a>
  <a href="${raiz}legal/aviso-de-privacidad.html">Aviso de privacidad</a>
  <a href="${raiz}legal/terminos-y-condiciones.html">Términos y condiciones</a>
  <a href="${raiz}legal/aviso-legal.html">Aviso legal</a>
  <a href="${raiz}legal/politica-de-cookies.html">Política de cookies</a>
  <a href="${raiz}gastronomia/">Gastronomía</a>
  <p>2DTODAY — Qué hacer hoy en Guadalajara y Jalisco.</p>
</footer>`;
}
/* Fin de pieHtml */

/* Inicio de paginaHtml */
export function paginaHtml({ titulo, descripcion, canonica, ogTipo = "website", ogImagen, jsonLd, cuerpo, raiz = "", ancho = false, noindex = false }) {
  const tituloLimpio = texto(titulo);
  const descripcionLimpia = truncar(descripcion, 150);
  const imagen = imagenSegura(ogImagen) || `${BASE_CANONICA}/logo.png`;
  const ld = jsonLd ? `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2).replace(/</g, "\\u003c")}\n</script>` : "";
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tituloLimpio)}</title>
<meta name="description" content="${esc(descripcionLimpia)}">${noindex ? '\n<meta name="robots" content="noindex">' : ""}
<link rel="canonical" href="${esc(canonica)}">
<meta property="og:type" content="${esc(ogTipo)}">
<meta property="og:site_name" content="2DTODAY">
<meta property="og:title" content="${esc(tituloLimpio)}">
<meta property="og:description" content="${esc(descripcionLimpia)}">
<meta property="og:url" content="${esc(canonica)}">
<meta property="og:image" content="${esc(imagen)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(tituloLimpio)}">
<meta name="twitter:description" content="${esc(descripcionLimpia)}">
<meta name="twitter:image" content="${esc(imagen)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" rel="stylesheet">${ld}
<style>${cssDetalle()}</style>
</head>
<body>
${cabeceraHtml(raiz)}
<main${ancho ? ' class="ancho"' : ""}>
${cuerpo}
</main>
${pieHtml(raiz)}
</body>
</html>
`;
}
/* Fin de paginaHtml */

/* Inicio de tarjetaHtml */
/* Tarjeta imagen 3; enlaceDetalle(urlId) decide el href según el host:
   Vercel /<id>/, Laragon/GitHub evento/?id=<id>. */
export function tarjetaHtml(info, enlaceDetalle) {
  const item = info.item;
  const nombre = texto(item.name);
  const enlace = enlaceDetalle(info.urlId);
  const imagen = imagenSegura(item.image_url);
  const fecha = fechaEs(item.start_date);
  const hora = horaValida(item.start_time);
  const chip = [fecha, hora].filter(Boolean).join(" · ") || texto(item.horario)
    || (Array.isArray(item.days) && item.days.length ? `${item.days.map(texto).filter(Boolean).join(", ")}${hora ? ` · ${hora}` : ""}` : "")
    || (Array.isArray(item.dias) ? item.dias.map(texto).filter(Boolean).join(", ") : "");
  const media = imagen
    ? `<img src="${esc(imagen)}" alt="${esc(nombre)}" loading="lazy" decoding="async">`
    : `<div class="placeholder">${iconoHTMLDe(item)}<span>2DTODAY</span></div>`;
  const datos = [texto(item.venue_name), texto(item.venue_city || item.ciudad),
    texto(item.categoryLabel || item.categoriaLabel)].filter(Boolean);
  if (texto(item.start_street) && texto(item.end_street))
    datos.push(`De ${texto(item.start_street)} a ${texto(item.end_street)}`);
  const precio = etiquetaPrecioTour(item); // v27: price 0 = Gratis
  const marcas = `${item.demo ? '<span class="chip demo">DEMO</span> ' : ""}${item.is_sponsored ? '<span class="chip">Patrocinado</span> ' : ""}`;
  return `<article class="card">
<div class="card-media">${media}${chip ? `<span class="chip horario">${esc(chip)}</span>` : ""}</div>
<div class="card-cuerpo">
<p>${iconoHTMLDe(item)} <span class="chip">${esc(texto(item.categoryLabel || item.categoriaLabel) || "Evento")}</span> ${marcas}</p>
<h3><a href="${esc(enlace)}">${esc(nombre)}</a></h3>
<ul class="datos-lista">${datos.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
<p class="precio">${esc(precio)}</p>
<p><a class="ver-mas" href="${esc(enlace)}">Ver más →</a></p>
</div>
</article>`;
}
/* Fin de tarjetaHtml */

/* Inicio de jsonLdDe */
function jsonLdDe(info, canonica, descripcion) {
  const item = info.item;
  const nombre = texto(item.name);
  const ciudad = texto(item.venue_city || item.ciudad) || "Guadalajara";
  const sede = texto(item.venue_name) || nombre;
  const tipo = { evento: "Event", carrera: "SportsEvent", bazar: "Event", lugar: "TouristAttraction", escapada: "TouristTrip", tour: "TouristTrip", ruta: "ItemList", publicidad: "WebPage" }[info.tipo] || "WebPage";
  const datos = { "@context": "https://schema.org", "@type": tipo, name: nombre, description: truncar(descripcion, 150), url: canonica };
  const fecha = /^\d{4}-\d{2}-\d{2}/.test(String(item.start_date || "")) ? String(item.start_date).slice(0, 10) : "";
  const hora = horaValida(item.start_time);
  if (fecha && ["Event", "SportsEvent"].includes(tipo)) datos.startDate = hora ? `${fecha}T${hora}:00` : fecha;
  if (tipo === "Event" || tipo === "SportsEvent") {
    datos.eventStatus = "https://schema.org/EventScheduled";
    datos.location = { "@type": "Place", name: sede, address: { "@type": "PostalAddress", addressLocality: ciudad, addressRegion: "Jalisco", addressCountry: "MX" } };
  } else if (tipo === "TouristAttraction") {
    datos.address = { "@type": "PostalAddress", addressLocality: ciudad, addressRegion: "Jalisco", addressCountry: "MX" };
  }
  const lat = Number(item.latitude), lng = Number(item.longitude);
  if (texto(item.latitude) && texto(item.longitude) && Number.isFinite(lat) && Number.isFinite(lng)) {
    const geo = { "@type": "GeoCoordinates", latitude: lat, longitude: lng };
    if (datos.location) datos.location.geo = geo; else datos.geo = geo;
  }
  const precioValor = precioTourValor(item);
  if (precioValor !== null) datos.offers = { "@type": "Offer", price: precioValor, priceCurrency: "MXN" };
  const imagen = imagenSegura(item.image_url);
  if (imagen) datos.image = imagen;
  const fuente = urlSegura(item.url);
  if (fuente) datos.sameAs = fuente;
  return datos;
}
/* Fin de jsonLdDe */

/* Inicio de renderDetalle */
/* HTML completo de la ficha. opciones: { raiz, enlaceDetalle, espacios,
   relacionados: [info...] }. raiz: "" en Vercel /<id>/, "../" en evento/. */
export function renderDetalle(info, opciones = {}) {
  const raiz = opciones.raiz ?? "";
  const enlaceDetalle = opciones.enlaceDetalle || ((urlId) => `${raiz}${urlId}/`);
  const item = info.item;
  const nombre = texto(item.name);
  const ciudad = texto(item.venue_city || item.ciudad) || "Guadalajara";
  const sede = texto(item.venue_name);
  const etiqueta = texto(item.categoryLabel || item.categoriaLabel) || "Evento";
  const canonica = `${BASE_CANONICA}/${info.urlId}/`;
  const resumen = texto(item.summary || item.descripcion || item.description);
  const fecha = fechaEs(item.start_date);
  const hora = horaValida(item.start_time);
  const descripcion = resumen || `${nombre} en ${sede || ciudad}, Jalisco${fecha ? `, ${fecha}` : ""}. Ficha de 2DTODAY con sede, horario, audiencia, accesibilidad y cómo llegar.`;
  const imagen = imagenSegura(item.image_url);

  const filas = [];
  if (fecha) filas.push(["Fecha", fecha + (hora ? ` · ${hora}` : "")]);
  if (texto(item.end_date) && texto(item.end_date) !== texto(item.start_date))
    filas.push(["Termina", fechaEs(item.end_date) + (horaValida(item.end_time) ? ` · ${horaValida(item.end_time)}` : "")]);
  if (sede) filas.push(["Sede", sede]);
  filas.push(["Ciudad", `${ciudad}, Jalisco`]);
  filas.push(["Categoría", etiqueta]);
  if (texto(item.zona)) filas.push(["Zona", texto(item.zona)]);
  if (texto(item.start_street)) filas.push(["Desde", texto(item.start_street)]);
  if (texto(item.end_street)) filas.push(["Hasta", texto(item.end_street)]);
  if (info.tipo === "tour" || texto(item.category).toLowerCase() === "tour") {
    const destino = [texto(item.destination_city), texto(item.destination_state)].filter(Boolean).join(", ");
    if (destino) filas.push(["Destino", destino]);
    if (diasTour(item).length) filas.push(["Días de salida", (item.days || []).map(texto).filter(Boolean).join(", ")]);
    const horarioTour = [horaValida(item.start_time), horaValida(item.end_time)].filter(Boolean).join("–");
    if (horarioTour) filas.push(["Horario", horarioTour]);
    if (texto(item.duration)) filas.push(["Duración", texto(item.duration)]);
    filas.push(["Precio", etiquetaPrecioTour(item)]);
  } else if (item.price !== undefined && item.price !== null && texto(item.price)) {
    filas.push(["Precio", etiquetaPrecioTour(item)]);
  } else if (precioTourValor(item) === 0) filas.push(["Precio", "Gratis"]);
  const dl = filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");

  let extra = "";
  const calles = Array.isArray(item.streets) ? item.streets.filter((t) => t && texto(t.name)) : [];
  if (calles.length) {
    extra += `<h2>${info.tipo === "bazar" ? "Calles que ocupa" : "Recorrido calle por calle"}</h2><ol>${calles.map((t) =>
      `<li><b>${esc(texto(t.name))}</b>${texto(t.from) || texto(t.to) ? `: ${esc(texto(t.from))} → ${esc(texto(t.to))}` : ""}${Number(t.distance_km) ? ` · ${Number(t.distance_km)} km` : ""}${texto(t.closure_start) ? ` · cierre ${esc(texto(t.closure_start))}–${esc(texto(t.closure_end))}` : ""}</li>`).join("")}</ol>`;
  }
  const paradas = Array.isArray(item.stops) ? item.stops.filter((t) => t && texto(t.name)) : [];
  if (paradas.length) {
    extra += `<h2>Paradas de la ruta</h2><ol>${paradas.map((t) =>
      `<li><b>${esc(texto(t.name))}</b>${t.is_sponsored ? ' · <span class="chip">Patrocinado</span>' : ""}${bloqueEstrellas(t)}${bloqueNegocio(t)}</li>`).join("")}</ol>`;
  }
  if (texto(item.nota)) extra += `<p>${esc(texto(item.nota))}</p>`;
  if (texto(item.editorial_review)) extra += `<h2>Reseña de 2DTODAY</h2><p>${esc(texto(item.editorial_review))}</p>`;

  const aud = etiquetas(item.audience ?? item.audiencia, AUDIENCIA);
  const acc = etiquetas(item.accessibility ?? item.accesibilidad, ACCESIBILIDAD);
  const lat = Number(item.latitude), lng = Number(item.longitude);
  const conCoords = texto(item.latitude) && texto(item.longitude) && Number.isFinite(lat) && Number.isFinite(lng);
  const mapaHref = `${raiz || "./"}?openEvent=${encodeURIComponent(String(item.id ?? info.urlId))}`;
  const comoLlegar = texto(item.como_llegar)
    || `${sede || nombre} está en ${ciudad}, Jalisco. Abre el pin en el mapa de 2DTODAY para ver la ubicación exacta y trazar tu ruta; confirma horario, acceso y boletos en la fuente oficial antes de ir.`;
  const fuente = urlSegura(item.url);
  const relacionados = Array.isArray(opciones.relacionados) ? opciones.relacionados : [];

  const cuerpo = `<p>${iconoHTMLDe(item)} <span class="chip">${esc(etiqueta)}</span>${item.is_sponsored ? ' <span class="chip">Patrocinado</span>' : ""}${item.demo ? ' <span class="chip demo">DEMO</span>' : ""}</p>
<h1>${esc(nombre)}</h1>
${bloqueEstrellas(item)}
${item.demo ? "<p>Ejemplo de formato: no es un lugar ni evento real.</p>" : ""}
${imagen ? `<img class="portada" src="${esc(imagen)}" alt="${esc(nombre)}" loading="lazy" decoding="async">` : ""}
<h2>Qué es</h2>
<p>${esc(nombre)} forma parte de ${esc(etiqueta)} en ${esc(ciudad)}, Jalisco, dentro del directorio de 2DTODAY. Esta ficha reúne los datos publicados por su fuente para que puedas ubicarlo en el mapa y sumarlo a tu plan.</p>
${resumen ? `<p>${esc(resumen)}</p>` : ""}
<dl class="datos">${dl}</dl>
${extra}
<h2>Para quién es</h2>
<p>${esc(aud.join(", ") || "Audiencia no publicada por la fuente.")}</p>
<h2>Accesibilidad</h2>
<p>${esc(acc.join(", ") || "Accesibilidad no publicada por la fuente.")}</p>
${bloqueAmenidades(item)}
${bloqueNegocio(item)}
<h2>Cómo llegar</h2>
<p>${esc(comoLlegar)} <a href="${esc(mapaHref)}">Ver el pin en el mapa de 2DTODAY</a>.${conCoords ? ` <a href="https://www.google.com/maps/dir/?api=1&amp;destination=${lat},${lng}" rel="noopener">Cómo llegar en tu app de mapas</a>.` : ""}</p>
${bloqueAdSense()}
${bloqueEspacioPropio(opciones.espacios, raiz)}
<p><a class="boton" href="${esc(mapaHref)}">Ver en el mapa</a>
<a class="boton secundario" href="${raiz}perfectday/">Armar mi Perfect Day</a></p>
${fuente ? `<p><a href="${esc(fuente)}" rel="noopener">Más información en la fuente oficial</a></p>` : ""}
${relacionados.length ? `<h2>También te puede interesar</h2><div class="tarjetas">${relacionados.map((r) => tarjetaHtml(r, enlaceDetalle)).join("\n")}</div>` : ""}
<p><a href="${raiz}hoy/">Ver qué hacer hoy en Guadalajara</a> · <a href="${raiz}conciertos/">Conciertos</a> · <a href="${raiz}bazares/">Bazares</a> · <a href="${raiz || "./"}">Volver al mapa</a></p>`;

  return paginaHtml({
    titulo: `${nombre} — ${ciudad}, Jalisco | 2DTODAY`,
    descripcion, canonica,
    ogTipo: info.tipo === "evento" || info.tipo === "carrera" || info.tipo === "bazar" ? "article" : "website",
    ogImagen: imagen || undefined,
    jsonLd: jsonLdDe(info, canonica, descripcion),
    cuerpo, raiz,
  });
}
/* Fin de renderDetalle */

/* Inicio de relacionadosDe */
/* Hasta 3 fichas de la misma categoría o ciudad, sin la propia. */
export function relacionadosDe(info, indice, maximo = 3) {
  const item = info.item;
  const ciudad = texto(item.venue_city || item.ciudad);
  const salida = [];
  for (const otro of indice.values()) {
    if (otro.urlId === info.urlId) continue;
    const mismaCategoria = texto(otro.item.category) && texto(otro.item.category) === texto(item.category);
    const mismaCiudad = ciudad && texto(otro.item.venue_city || otro.item.ciudad) === ciudad;
    if (mismaCategoria || mismaCiudad) salida.push(otro);
    if (salida.length >= maximo) break;
  }
  return salida;
}
/* Fin de relacionadosDe */

/* Inicio de renderNoEncontrado */
export function renderNoEncontrado(raiz = "") {
  return paginaHtml({
    titulo: "No encontrado | 2DTODAY",
    descripcion: "Esta ficha no existe o ya no está publicada en 2DTODAY. Revisa qué hacer hoy en Guadalajara y Jalisco.",
    canonica: `${BASE_CANONICA}/`,
    noindex: true,
    cuerpo: `<h1>No encontramos esta ficha</h1>
<p>Puede que el evento ya haya pasado o que el enlace esté incompleto. Revisa la agenda de hoy o abre el mapa completo de Guadalajara y Jalisco.</p>
<p><a class="boton" href="${raiz}hoy/">Qué hacer hoy</a>
<a class="boton secundario" href="${raiz || "./"}">Volver al mapa</a></p>`,
    raiz,
  });
}
/* Fin de renderNoEncontrado */
