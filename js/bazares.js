/* bazares.js — 2DTODAY v19
   Bazares y tianguis (bazares.json): zona translúcida (Polygon) + línea
   de cada calle (streets[].coordinates, de calle X a calle XX) en el
   mapa. Contrato de cada bazar: id, name, start_date, start_time,
   end_date, end_time, latitude, longitude, venue_name, venue_city,
   summary, image_url, url, category:"bazar",
   categoryLabel:"Bazares y tianguis", color, audience, accessibility,
   is_sponsored, demo (bool), tipo:"bazar"|"tianguis",
   dias:["sábado"], horario:"09:00–15:00",
   streets:[{name,from,to,coordinates:[[lng,lat],...]}],
   zone:{type:"Polygon",coordinates:[[[lng,lat],...]]} (puede ser null),
   start_street, end_street.
   El bazar demo se muestra siempre (como la carrera demo), etiquetado.
   Sin coordenadas válidas no se inventa zona ni calle: solo el pin si
   latitude/longitude son válidas (eso lo pinta js/app.js). */
import { coordenadasRutaValidas, capaAntesDeEtiquetas } from "./carreras.js";

const FUENTE_ZONAS = "bazares-zonas";
const FUENTE_CALLES = "bazares-calles";

/* Inicio de esBazarDemo */
// Demo: flag demo:true o id/nombre con "demo"/"ejemplo". Nunca caduca
// en pantalla: siempre visible para revisar cómo se pinta la zona.
export function esBazarDemo(bazar) {
  if (bazar?.demo === true) return true;
  const texto = `${bazar?.id || ""} ${bazar?.name || ""}`.toLowerCase();
  return /ejemplo|demo/.test(texto);
}
/* Fin de esBazarDemo */

/* Inicio de anilloZonaValido */
// Anillo exterior del Polygon con pares [lng,lat] válidos y cerrado
// (MapLibre exige primer punto == último). Menos de 4 puntos: sin zona.
export function anilloZonaValido(bazar) {
  const anillos = bazar?.zone?.type === "Polygon" ? bazar.zone.coordinates : null;
  if (!Array.isArray(anillos) || !anillos.length) return [];
  const anillo = coordenadasRutaValidas(anillos[0]);
  if (anillo.length < 3) return [];
  const [lng0, lat0] = anillo[0];
  const [lngN, latN] = anillo[anillo.length - 1];
  if (lng0 !== lngN || lat0 !== latN) anillo.push([lng0, lat0]);
  return anillo.length >= 4 ? anillo : [];
}
/* Fin de anilloZonaValido */

/* Inicio de featuresBazares */
// GeoJSON de zonas (Polygon) y calles (LineString) de los bazares
// visibles. Función pura: se puede verificar sin mapa.
export function featuresBazares(bazares) {
  const zonas = [], calles = [];
  for (const b of bazares || []) {
    const color = typeof b?.color === "string" && b.color ? b.color : "#B45309";
    const anillo = anilloZonaValido(b);
    if (anillo.length) {
      zonas.push({ type: "Feature",
        properties: { id: String(b.id || ""), name: String(b.name || ""), color },
        geometry: { type: "Polygon", coordinates: [anillo] } });
    }
    for (const calle of b?.streets || []) {
      const coords = coordenadasRutaValidas(calle?.coordinates);
      if (coords.length < 2) continue; // calle sin geometría válida: no se inventa
      calles.push({ type: "Feature",
        properties: { id: String(b.id || ""), name: String(calle.name || ""), color },
        geometry: { type: "LineString", coordinates: coords } });
    }
  }
  return {
    zonas: { type: "FeatureCollection", features: zonas },
    calles: { type: "FeatureCollection", features: calles },
  };
}
/* Fin de featuresBazares */

/* Inicio de pintarBazares */
// Pinta/actualiza zona + calles con setData sobre fuentes únicas: la
// auto-actualización de JSON no duplica capas ni fuentes. Lista vacía
// = se limpian los datos (categoría exclusiva: fuera de Todas/Bazares
// no queda zona de bazar en el mapa).
export function pintarBazares(map, bazares) {
  if (!map || (typeof map.isStyleLoaded === "function" && !map.isStyleLoaded())) return;
  const { zonas, calles } = featuresBazares(bazares);
  try {
    if (map.getSource(FUENTE_ZONAS)) map.getSource(FUENTE_ZONAS).setData(zonas);
    else map.addSource(FUENTE_ZONAS, { type: "geojson", data: zonas });
    if (map.getSource(FUENTE_CALLES)) map.getSource(FUENTE_CALLES).setData(calles);
    else map.addSource(FUENTE_CALLES, { type: "geojson", data: calles });
    if (!map.getLayer("bazares-zona-relleno")) {
      map.addLayer({ id: "bazares-zona-relleno", type: "fill", source: FUENTE_ZONAS,
        paint: { "fill-color": ["coalesce", ["get", "color"], "#B45309"], "fill-opacity": 0.22 } }, capaAntesDeEtiquetas(map));
    }
    if (!map.getLayer("bazares-zona-borde")) {
      map.addLayer({ id: "bazares-zona-borde", type: "line", source: FUENTE_ZONAS,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["coalesce", ["get", "color"], "#B45309"], "line-width": 2.5, "line-dasharray": [2, 1.5] } }, capaAntesDeEtiquetas(map));
    }
    const antesDe = capaAntesDeEtiquetas(map);
    if (antesDe) for (const lid of ["bazares-zona-relleno", "bazares-zona-borde", "bazares-calles-linea"]) {
      if (map.getLayer(lid)) map.moveLayer(lid, antesDe);
    }
    if (!map.getLayer("bazares-calles-linea")) {
      map.addLayer({ id: "bazares-calles-linea", type: "line", source: FUENTE_CALLES,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["coalesce", ["get", "color"], "#B45309"], "line-width": 6, "line-opacity": 0.85 } }, capaAntesDeEtiquetas(map));
    }
  } catch (e) { /* un bazar malo no tumba el mapa */ }
}
/* Fin de pintarBazares */

/* Inicio de ocultarBazares */
// Quita zona y calles del mapa (al salir de Todas/Bazares o favoritos).
export function ocultarBazares(map) {
  pintarBazares(map, []);
}
/* Fin de ocultarBazares */
