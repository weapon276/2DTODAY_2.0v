/* categorias.js — 2DTODAY v2.0
   Las 20 categorías de datos (19 de lugares/eventos + festival).
   Color, fondo, icono Material Symbols Rounded y etiqueta exactos del
   sitio original donde ya existían; color propio de la paleta donde la
   categoría es nueva en v2.0 (theatre, arts_centre, events_venue,
   memorial, festival). Ver MAPEO-CATEGORIAS.md.
   Grupos: General, Cultura, Aire libre, Entretenimiento.
   "all" es solo un filtro, no una categoría de dato. */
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
  memorial:       { color: "#2979FF", bg: "#E3F2FD", icon: "account_balance",  label: "Memoriales",           group: "Cultura" },
  park:           { color: "#a8e0a8", bg: "#D1FAE5", icon: "park",             label: "Parques",              group: "Aire libre" },
  zoo:            { color: "#E91E63", bg: "#FCE4EC", icon: "pets",             label: "Zoológicos",           group: "Aire libre" },
  aquarium:       { color: "#a1dede", bg: "#CFFAFE", icon: "water",            label: "Acuarios",             group: "Aire libre" },
  movie_theater:  { color: "#fffaaa", bg: "#FFFDE7", icon: "theaters",         label: "Cines Alternativos",     group: "Entretenimiento" },
  stadium:        { color: "#008080", bg: "#FEE2E2", icon: "stadium",          label: "Estadios",             group: "Entretenimiento" },
  amusement_park: { color: "#801459", bg: "#FCE4EC", icon: "attractions",      label: "Centro de Diversiones", group: "Entretenimiento" },
  bowling_alley:  { color: "#228b22", bg: "#EDE9FE", icon: "sports_esports",   label: "Boliches",             group: "Entretenimiento" },
  dance:          { color: "#f7b2dc", bg: "#FDF2F8", icon: "music_note",       label: "Danza & Baile",          group: "Entretenimiento" },
  parade:         { color: "#9d6306", bg: "#FFEDD5", icon: "festival",         label: "Desfiles",             group: "Entretenimiento" },
  circus:         { color: "#cca300", bg: "#FEF9C3", icon: "festival",         label: "Circos",               group: "Entretenimiento" },
  events_venue:   { color: "#0891B2", bg: "#CFFAFE", icon: "location_city",    label: "Recinto de eventos",   group: "Entretenimiento" },
  /* Filtro de carreras (js/carreras.js, carreras.json): no es una categoría
     de lugar, es un tipo de evento con ruta calle por calle. */
  carreras:       { color: "#DC2626", bg: "#FEE2E2", icon: "directions_run",  label: "Carreras",             group: "Entretenimiento" },
  rutas_comida:   { color: "#EA580C", bg: "#FFEDD5", icon: "restaurant",      label: "Rutas de comida",      group: "Entretenimiento" },
  /* Bazares y tianguis (js/bazares.js, bazares.json): zona + calles en
     el mapa, categoría exclusiva como Carreras. */
  bazar:          { color: "#B45309", bg: "#FEF3C7", icon: "storefront",      label: "Bazares y tianguis",   group: "Entretenimiento" },
};
export const GROUPS = ["General", "Cultura", "Aire libre", "Entretenimiento"];
/* Inicio de catOf */
export function catOf(key) { return CATEGORIES[key] || CATEGORIES.events; }
/* Fin de catOf */
