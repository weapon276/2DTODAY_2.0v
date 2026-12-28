/* categorias.js — 2DTODAY v2.0
   Las categorías de datos de lugares/eventos + festival.
   Color, fondo, icono Material Symbols Rounded y etiqueta exactos del
   sitio original donde ya existían; color propio de la paleta donde la
   categoría es nueva en v2.0 (theatre, arts_centre, events_venue,
   festival). Ver MAPEO-CATEGORIAS.md.
   Grupos: General, Cultura, Aire libre, Entretenimiento.
   "all" es solo un filtro, no una categoría de dato. */
/* Inicio de icono de boliche SVG (v22) */
/* Bola con agujeros + pino, dibujado en SVG inline: se ve igual en
   cualquier navegador, sin depender de que la fuente de iconos traiga
   la ligadura. currentColor hereda el color de la categoría/pin. */
export const ICONO_BOLICHE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M2.6 16.2a5.4 5.4 0 1 0 10.8 0 5.4 5.4 0 1 0-10.8 0ZM6.1 13.7a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0ZM9.2 15.2a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0ZM6.9 17.3a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0Z"/><path d="M16.9 2.4c1.8 0 2.9 1.3 2.9 3 0 1.1-.5 1.9-.9 2.7-.4.7-.7 1.4-.7 2.4l.8 5.1c.2 1.6-.9 3-2.5 3h-.2c-1.6 0-2.7-1.4-2.5-3l.8-5.1c0-1-.3-1.7-.7-2.4-.4-.8-.9-1.6-.9-2.7 0-1.7 1.1-3 2.9-3h1Z"/></svg>`;
/* Fin de icono de boliche SVG (v22) */

export const CATEGORIES = {
  all:            { color: "#1D6A5E", bg: "#E6F2F0", icon: "explore",          label: "Todas",                group: "General" },
  events:         { color: "#E91E63", bg: "#FCE4EC", icon: "event",            label: "Eventos",              group: "General" },
  festival:       { color: "#F97316", bg: "#FFEDD5", icon: "festival",         label: "Festivales",           group: "Entretenimiento" },
  museum:         { color: "#114711", bg: "#E6F2F0", icon: "museum",           label: "Museos",               group: "Cultura" },
  art_gallery:    { color: "#ca2c92", bg: "#FEF8E7", icon: "palette",          label: "Galerías",             group: "Cultura" },
  theatre:        { color: "#6D28D9", bg: "#EDE9FE", icon: "theater_comedy",   label: "Teatro",               group: "Cultura" },
  arts_centre:    { color: "#EAB308", bg: "#FEF9C3", icon: "handyman",         label: "Centro de arte / Taller", group: "Cultura" },
  library:        { color: "#004040", bg: "#E0F2F2", icon: "local_library",    label: "Biblioteca",          group: "Cultura" },
  church:         { color: "#8B5CF6", bg: "#EDE9FE", icon: "church",           label: "Iglesias",             group: "Cultura" },
  monument:       { color: "#2979FF", bg: "#E3F2FD", icon: "account_balance",  label: "Monumentos",           group: "Cultura" },
  park:           { color: "#2F9E44", bg: "#D3F9D8", icon: "park",             label: "Parques",              group: "Aire libre" },
  zoo:            { color: "#E91E63", bg: "#FCE4EC", icon: "pets",             label: "Zoológicos",           group: "Aire libre" },
  aquarium:       { color: "#a1dede", bg: "#CFFAFE", icon: "water",            label: "Acuarios",             group: "Aire libre" },
  movie_theater:  { color: "#fffaaa", bg: "#FFFDE7", icon: "theaters",         label: "Cines Alternativos",     group: "Entretenimiento" },
  stadium:        { color: "#008080", bg: "#FEE2E2", icon: "stadium",          label: "Estadios",             group: "Entretenimiento" },
  /* Unidades deportivas (v25): polideportivos y unidades municipales,
     azul deportivo propio para no chocar con Parques/Estadios/Boliches. */
  unidad_deportiva:{ color: "#1546A0", bg: "#E3F2FD", icon: "sports_soccer",   label: "Unidades deportivas",  group: "Aire libre" },
  amusement_park: { color: "#801459", bg: "#FCE4EC", icon: "attractions",      label: "Centro de Diversiones", group: "Entretenimiento" },
  /* Boliches (v22): SVG propio, nunca ligadura de fuente. La ligadura
     anterior no renderizaba en el navegador de Alan y se veía el texto
     del nombre del icono en la pastilla. */
  bowling_alley:  { color: "#228b22", bg: "#E6FCF5", icon: "", iconSvg: ICONO_BOLICHE_SVG, label: "Boliches", group: "Entretenimiento" },
  dance:          { color: "#f7b2dc", bg: "#FDF2F8", icon: "music_note",       label: "Danza & Baile",          group: "Entretenimiento" },
  parade:         { color: "#9d6306", bg: "#FFEDD5", icon: "festival",         label: "Desfiles",             group: "Entretenimiento" },
  circus:         { color: "#cca300", bg: "#FEF9C3", icon: "festival",         label: "Circos",               group: "Entretenimiento" },
  events_venue:   { color: "#0891B2", bg: "#CFFAFE", icon: "location_city",    label: "Recinto de eventos",   group: "Entretenimiento" },
  /* Filtro de carreras (js/carreras.js, carreras.json): no es una categoría
     de lugar, es un tipo de evento con ruta calle por calle. */
  carreras:       { color: "#DC2626", bg: "#FEE2E2", icon: "directions_run",  label: "Carreras",             group: "Entretenimiento" },
  rutas_comida:   { color: "#EA580C", bg: "#FFEDD5", icon: "restaurant",      label: "Gastronomía",      group: "Entretenimiento" },
  /* Bazares y tianguis (js/bazares.js, bazares.json): zona + calles en
     el mapa, categoría exclusiva como Carreras. */
  bazar:          { color: "#B45309", bg: "#FEF3C7", icon: "storefront",      label: "Bazares y tianguis",   group: "Entretenimiento" },
  /* Tours (v27, tour.json): gratis o pagados, en Escapaditas y el mapa. */
  tour:           { color: "#10B981", bg: "#D1FAE5", icon: "tour",            label: "Tour",                 group: "Aire libre" },
};
export const GROUPS = ["General", "Cultura", "Aire libre", "Entretenimiento"];
/* Inicio de catOf */
export function catOf(key) { return CATEGORIES[key] || CATEGORIES.events; }
/* Fin de catOf */

/* Inicio de esColorClaroCategoria (v26) */
/* Colores claros de categoría (#fffaaa Cines Alternativos, #a1dede
   Acuarios, #f7b2dc Danza & Baile, #cca300 Circos, #EAB308 dorado):
   sobre ellos el icono blanco se pierde, así que va oscuro. Se calcula
   por luminancia relativa para que cualquier color futuro claro
   también reciba icono oscuro sin tocar listas a mano. */
export function esColorClaroCategoria(color) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(color || "").trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const canal = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const luminancia = 0.2126 * canal(n >> 16 & 255) + 0.7152 * canal(n >> 8 & 255) + 0.0722 * canal(n & 255);
  return luminancia > 0.38;
}
/* Fin de esColorClaroCategoria (v26) */

/* Inicio de colorIconoSobreCategoria (v26) */
/* Color del glifo sobre el círculo de la categoría: blanco en colores
   saturados/oscuros, oscuro legible en colores claros. Es el MISMO
   criterio que usa el pin del mapa (data-claro en js/app.js). */
export function colorIconoSobreCategoria(color) {
  return esColorClaroCategoria(color) ? "#18181B" : "#FFFFFF";
}
/* Fin de colorIconoSobreCategoria (v26) */

/* Inicio de iconoPinCategoriaHTML (v26) */
/* El icono de categoría en lista/menú/tarjeta/búsqueda es EL MISMO del
   pin del mapa: círculo relleno del color de la categoría con el
   glifo blanco (u oscuro si el color es claro). Antes era el glifo
   pálido sobre fondo claro y en Cines Alternativos (#fffaaa) se
   perdía. claseExtra: cat-pin-icono-sm | cat-pin-icono-lg. */
export function iconoPinCategoriaHTML(cat, claseExtra = "") {
  const color = cat?.color || "#1D6A5E";
  return `<span class="cat-pin-icono ${claseExtra}" aria-hidden="true" ` +
    `style="background:${color};color:${colorIconoSobreCategoria(color)}">` +
    `${iconoCategoriaHTML(cat, "ms cat-pin-icono-glifo")}</span>`;
}
/* Fin de iconoPinCategoriaHTML (v26) */

/* Inicio de iconoCategoriaHTML */
/* Único render de icono de categoría: SVG propio si la categoría lo
   trae (Boliches), si no la ligadura Material Symbols. Así ningún
   nombre de icono puede verse como texto en pastilla/pin/tarjeta. */
export function iconoCategoriaHTML(cat, clase = "ms", estilo = "", id = "") {
  const style = estilo ? ` style="${estilo}"` : "";
  const idAttr = id ? ` id="${id}"` : "";
  if (cat?.iconSvg) return `<span class="${clase} icono-svg"${idAttr} aria-hidden="true"${style}>${cat.iconSvg}</span>`;
  return `<span class="${clase}"${idAttr} aria-hidden="true"${style}>${cat?.icon || "event"}</span>`;
}
/* Fin de iconoCategoriaHTML */
