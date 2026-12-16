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
  museum:         { color: "#1D6A5E", bg: "#E6F2F0", icon: "museum",           label: "Museos",               group: "Cultura" },
  art_gallery:    { color: "#F5B027", bg: "#FEF8E7", icon: "palette",          label: "Galerías",             group: "Cultura" },
  theatre:        { color: "#6D28D9", bg: "#EDE9FE", icon: "theater_comedy",   label: "Teatro",               group: "Cultura" },
  arts_centre:    { color: "#EAB308", bg: "#FEF9C3", icon: "handyman",         label: "Centro de arte / Taller", group: "Cultura" },
  library:        { color: "#CA8A04", bg: "#FEF9C3", icon: "local_library",    label: "Bibliotecas",          group: "Cultura" },
  church:         { color: "#8B5CF6", bg: "#EDE9FE", icon: "church",           label: "Iglesias",             group: "Cultura" },
  monument:       { color: "#2979FF", bg: "#E3F2FD", icon: "attractions",      label: "Monumentos",           group: "Cultura" },
  memorial:       { color: "#2979FF", bg: "#E3F2FD", icon: "account_balance",  label: "Memoriales",           group: "Cultura" },
  park:           { color: "#10B981", bg: "#D1FAE5", icon: "park",             label: "Parques",              group: "Aire libre" },
  zoo:            { color: "#E91E63", bg: "#FCE4EC", icon: "pets",             label: "Zoológicos",           group: "Aire libre" },
  aquarium:       { color: "#0891B2", bg: "#CFFAFE", icon: "water",            label: "Acuarios",             group: "Aire libre" },
  movie_theater:  { color: "#DB2777", bg: "#FCE7F3", icon: "theaters",         label: "Cine Alternativo",     group: "Entretenimiento" },
  stadium:        { color: "#DC2626", bg: "#FEE2E2", icon: "stadium",          label: "Estadios",             group: "Entretenimiento" },
  amusement_park: { color: "#E11D48", bg: "#FFE4E6", icon: "attractions",      label: "Parques de diversiones", group: "Entretenimiento" },
  bowling_alley:  { color: "#7C3AED", bg: "#EDE9FE", icon: "sports_esports",   label: "Boliches",             group: "Entretenimiento" },
  dance:          { color: "#D946EF", bg: "#FAE8FF", icon: "music_note",       label: "Danza/Baile",          group: "Entretenimiento" },
  parade:         { color: "#F97316", bg: "#FFEDD5", icon: "festival",         label: "Desfiles",             group: "Entretenimiento" },
  events_venue:   { color: "#0891B2", bg: "#CFFAFE", icon: "location_city",    label: "Recinto de eventos",   group: "Entretenimiento" },
  /* Filtro de carreras (js/carreras.js, carreras.json): no es una categoría
     de lugar, es un tipo de evento con ruta calle por calle. */
  carreras:       { color: "#DC2626", bg: "#FEE2E2", icon: "directions_run",  label: "Carreras",             group: "Entretenimiento" },
  rutas_comida:   { color: "#EA580C", bg: "#FFEDD5", icon: "restaurant",      label: "Rutas de comida",      group: "Entretenimiento" },
};
export const GROUPS = ["General", "Cultura", "Aire libre", "Entretenimiento"];
/* Inicio de catOf */
export function catOf(key) { return CATEGORIES[key] || CATEGORIES.events; }
/* Fin de catOf */
