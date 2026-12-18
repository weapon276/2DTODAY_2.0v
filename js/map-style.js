/* map-style.js — 2DTODAY v2.0
   Estilo propio "2DTODAY" para MapLibre + OpenFreeMap.
   NO se usa la URL del estilo liberty/dark tal cual: se descarga el JSON
   de liberty (111 capas, fuente openmaptiles en tiles.openfreemap.org/planet,
   glyphs Noto Sans) y se transforma en código con la paleta original.
   Los glyphs de OpenFreeMap son Noto Sans: los nombres de calles usan
   Noto Sans Bold/Regular (Plus Jakarta Sans queda solo para la UI).
   La versión oscura usa las variables dark originales, sin filtro invert.
   Atribución obligatoria: © OpenStreetMap contributors. */
/* Inicio de fetchLibertyStyle */
export async function fetchLibertyStyle() {
  const res = await fetch("https://tiles.openfreemap.org/styles/liberty");
  if (!res.ok) throw new Error("No se pudo cargar el estilo base de OpenFreeMap");
  return res.json();
}
/* Fin de fetchLibertyStyle */

/* Inicio de paint */
function paint(layer, patch) {
  if (!layer.paint) layer.paint = {};
  Object.assign(layer.paint, patch);
}
/* Fin de paint */
/* Inicio de layout */
function layout(layer, patch) {
  if (!layer.layout) layer.layout = {};
  Object.assign(layer.layout, patch);
}
/* Fin de layout */


/* Inicio de limpiarNulosEstilo */
// Guarda contra "Expected value to be of type number, but found null":
// si el estilo base trae null en paint/layout/minzoom/maxzoom, se quita
// la propiedad (MapLibre usa su valor por defecto) en vez de pasarlo.
function limpiarNulosEstilo(estilo) {
  for (const capa of estilo.layers || []) {
    for (const grupo of ["paint", "layout"]) {
      if (!capa[grupo]) continue;
      for (const clave of Object.keys(capa[grupo])) {
        if (capa[grupo][clave] === null || capa[grupo][clave] === undefined) delete capa[grupo][clave];
      }
    }
    if (!Number.isFinite(capa.minzoom)) delete capa.minzoom;
    if (!Number.isFinite(capa.maxzoom)) delete capa.maxzoom;
  }
  return estilo;
}
/* Fin de limpiarNulosEstilo */

/* Transforma el estilo liberty en el estilo claro "2DTODAY". */
/* Inicio de to2dtodayStyle */
export function to2dtodayStyle(base) {
  const s = JSON.parse(JSON.stringify(base));
  s.name = "2DTODAY";
  for (const l of s.layers) {
    switch (l.id) {
      case "background": paint(l, { "background-color": "#FDFBF7" }); break;
      case "water": paint(l, { "fill-color": "#E3F2FD" }); break;
      case "waterway_river": paint(l, { "line-color": "#2979FF", "line-opacity": 0.55 }); break;
      case "waterway_other": paint(l, { "line-color": "#93C5FD" }); break;
      case "park": paint(l, { "fill-color": "#D1FAE5" }); break;
      case "landcover_wood": paint(l, { "fill-color": "#E6F2F0" }); break;
      case "landcover_grass": paint(l, { "fill-color": "#E6F2F0" }); break;
      case "landuse_residential": paint(l, { "fill-color": "#FDFBF7" }); break;
      case "building": paint(l, { "fill-color": "#E4E4E7", "fill-outline-color": "#D4D4D8" }); break;
      case "building-3d": paint(l, { "fill-extrusion-color": "#E4E4E7" }); break;
      case "road_motorway": case "bridge_motorway": case "tunnel_motorway":
        paint(l, { "line-color": "#FEF8E7" }); break;
      case "road_motorway_casing": case "bridge_motorway_casing": case "tunnel_motorway_casing":
        paint(l, { "line-color": "#F5B027" }); break;
      case "road_trunk_primary": case "bridge_trunk_primary": case "tunnel_trunk_primary":
        paint(l, { "line-color": "#FFFFFF" }); break;
      case "road_trunk_primary_casing": case "bridge_trunk_primary_casing": case "tunnel_trunk_primary_casing":
        paint(l, { "line-color": "#F5B027" }); break;
      case "road_secondary_tertiary": case "bridge_secondary_tertiary": case "tunnel_secondary_tertiary":
        paint(l, { "line-color": "#FFFFFF" }); break;
      case "road_secondary_tertiary_casing": case "bridge_secondary_tertiary_casing": case "tunnel_secondary_tertiary_casing":
        paint(l, { "line-color": "#E4E4E7" }); break;
      case "road_minor": case "bridge_street": case "tunnel_minor":
        paint(l, { "line-color": "#F4F4F5" }); break;
      case "road_minor_casing": case "bridge_street_casing": case "tunnel_street_casing":
        paint(l, { "line-color": "#E4E4E7" }); break;
      case "road_path_pedestrian": case "bridge_path_pedestrian": case "tunnel_path_pedestrian":
        paint(l, { "line-color": "#E6F2F0" }); break;
      case "road_major_rail": case "bridge_major_rail": case "tunnel_major_rail":
        paint(l, { "line-color": "#A1A1AA" }); break;
      case "boundary_2": paint(l, { "line-color": "#1D6A5E" }); break;
      case "boundary_3": paint(l, { "line-color": "#2A8C7C" }); break;
      /* Nombres de calles: negro sobre halo crema, visibles desde zoom 12. */
      case "highway-name-major": case "highway-name-minor": case "highway-name-path":
        l.minzoom = 12;
        layout(l, { "text-font": ["Noto Sans Bold"], "text-size": 13.5 });
        paint(l, { "text-color": "#18181B", "text-halo-color": "#FDFBF7", "text-halo-width": 1.5 });
        break;
      case "label_city": case "label_city_capital":
        layout(l, { "text-font": ["Noto Sans Bold"] });
        paint(l, { "text-color": "#1D6A5E", "text-halo-color": "#FDFBF7", "text-halo-width": 1.5 });
        break;
      case "label_state":
        layout(l, { "text-font": ["Noto Sans Bold"] });
        paint(l, { "text-color": "#1D6A5E", "text-halo-color": "#FDFBF7", "text-halo-width": 1.5 });
        break;
      case "label_town": case "label_village":
        paint(l, { "text-color": "#52525B", "text-halo-color": "#FDFBF7" });
        break;
      /* POIs genéricos del mapa base apagados: los museos, talleres, arte
         y monumentos los pone 2DTODAY desde lugares.json, con su color. */
      case "poi_r20": case "poi_r7": case "poi_r1": case "poi_transit":
        layout(l, { "visibility": "none" });
        break;
      default: break;
    }
  }
  return limpiarNulosEstilo(s);
}
/* Fin de to2dtodayStyle */

/* Versión oscura propia, con las variables dark originales. */
/* Inicio de to2dtodayDarkStyle */
export function to2dtodayDarkStyle(base) {
  const s = to2dtodayStyle(base);
  s.name = "2DTODAY oscuro";
  for (const l of s.layers) {
    switch (l.id) {
      case "background": paint(l, { "background-color": "#18181B" }); break;
      case "water": paint(l, { "fill-color": "#134E4A" }); break;
      case "park": paint(l, { "fill-color": "#134E4A" }); break;
      case "landcover_wood": case "landcover_grass": paint(l, { "fill-color": "#27272A" }); break;
      case "building": paint(l, { "fill-color": "#3F3F46", "fill-outline-color": "#52525B" }); break;
      case "road_motorway_casing": case "road_trunk_primary_casing":
        paint(l, { "line-color": "#2A8C7C" }); break;
      case "road_motorway": case "road_trunk_primary": case "road_secondary_tertiary":
        paint(l, { "line-color": "#27272A" }); break;
      case "road_minor": case "bridge_street": paint(l, { "line-color": "#3F3F46" }); break;
      case "highway-name-major": case "highway-name-minor": case "highway-name-path":
        paint(l, { "text-color": "#FAFAFA", "text-halo-color": "#18181B" }); break;
      case "label_city": case "label_city_capital": case "label_state":
        paint(l, { "text-color": "#4DB6AC", "text-halo-color": "#18181B" }); break;
      case "label_town": case "label_village":
        paint(l, { "text-color": "#A1A1AA", "text-halo-color": "#18181B" }); break;
      default: break;
    }
  }
  return s;
}
/* Fin de to2dtodayDarkStyle */
