/* carreras.js — 2DTODAY v2.0
   Carreras: se leen de carreras.json igual que eventos.json / lugares.json.
   La ruta se pinta siguiendo la geometría real calle por calle (GeoJSON
   LineString, giro por giro en las esquinas), nunca como línea recta A→B.
   - Antes de empezar: línea punteada gris/verde.
   - En curso: relleno magenta #E91E63 con borde blanco.
   - Tramo seleccionado (al tocarlo en la lista o en el mapa): amarillo #F5B027.
   - Pin A verde #1D6A5E en la salida, pin de meta magenta en la llegada.
   - La ruta solo se muestra en su ventana de tiempo (start → end);
     fuera de ella se oculta y las calles se "liberan".
   - Si route_status es "por confirmar", NO se pinta ruta: solo el pin
     del recinto. Nunca se inventa una ruta. */

/* Inicio de estadoCarrera */
export function estadoCarrera(carrera, ahora = new Date()) {
  const inicio = new Date(`${carrera.start_date}T${carrera.start_time || "00:00"}:00-06:00`);
  const fin = new Date(`${carrera.end_date || carrera.start_date}T${carrera.end_time || "23:59"}:00-06:00`);
  if (ahora < inicio) return "Próxima";
  if (ahora > fin) return "Terminada";
  return "En curso";
}
/* Fin de estadoCarrera */

/* Inicio de carreraActiva */
export function carreraActiva(carrera, ahora = new Date()) {
  return estadoCarrera(carrera, ahora) !== "Terminada";
}
/* Fin de carreraActiva */

/* Inicio de tieneRuta */
export function tieneRuta(carrera) {
  const coords = carrera.route?.coordinates || [];
  return (carrera.route_status || "").toLowerCase() !== "por confirmar" && coords.length >= 2;
}
/* Fin de tieneRuta */

/* Distancia real (Haversine) de una geometría, en km. */
/* Inicio de distanciaKm */
export function distanciaKm(coords) {
  const R = 6371;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [lo1, la1] = coords[i].map((v) => (v * Math.PI) / 180);
    const [lo2, la2] = coords[i + 1].map((v) => (v * Math.PI) / 180);
    const h = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
    total += 2 * R * Math.asin(Math.sqrt(h));
  }
  return total;
}
/* Fin de distanciaKm */

/* Inicio de distanciaTotalCarrera */
export function distanciaTotalCarrera(carrera) {
  return distanciaKm(carrera.route?.coordinates || []);
}
/* Fin de distanciaTotalCarrera */

/* Pinta las rutas activas en el mapa. Devuelve los ids de capa creados. */
/* Inicio de pintarCarreras */
export function pintarCarreras(map, carreras, ahora = new Date()) {
  if (!map || typeof map.isStyleLoaded === "function" && !map.isStyleLoaded()) return [];
  const capas = [];
  for (const c of carreras) {
    if (!tieneRuta(c) || !carreraActiva(c, ahora)) continue;
    const estado = estadoCarrera(c, ahora);
    const id = `carrera-${c.id}`;
    const geo = { type: "Feature", geometry: c.route, properties: { id: c.id, name: c.name } };
    try {
      if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: geo });
      else map.getSource(id).setData(geo);
    } catch (e) { return capas; }
    // Borde blanco (calle completa) + relleno según estado.
    try {
    if (!map.getLayer(`${id}-borde`)) {
      map.addLayer({ id: `${id}-borde`, type: "line", source: id,
        paint: { "line-color": "#FFFFFF", "line-width": 10, "line-opacity": 0.9 } });
      map.addLayer({ id: `${id}-linea`, type: "line", source: id,
        paint: { "line-color": estado === "En curso" ? "#E91E63" : "#1D6A5E",
                 "line-width": 6,
                 "line-dasharray": estado === "En curso" ? [1, 0] : [2, 2] } });
    }
    } catch (e) { return capas; }
    capas.push(id);
    // Tramos: una capa por tramo para poder seleccionarlo en amarillo.
    (c.streets || []).forEach((t, i) => {
      const tid = `${id}-tramo-${i}`;
      const tgeo = { type: "Feature", geometry: { type: "LineString", coordinates: t.coordinates || [] },
        properties: { carrera: c.id, tramo: i, name: t.name } };
      if (!tgeo.geometry.coordinates.length) return;
      if (!map.getSource(tid)) map.addSource(tid, { type: "geojson", data: tgeo });
      if (!map.getLayer(tid)) {
        map.addLayer({ id: tid, type: "line", source: tid,
          paint: { "line-color": "#F5B027", "line-width": 8, "line-opacity": 0 } });
      }
    });
  }
  return capas;
}
/* Fin de pintarCarreras */

/* Resalta un tramo en amarillo #F5B027 y apaga los demás de esa carrera. */
/* Inicio de resaltarTramo */
export function resaltarTramo(map, carreraId, indiceTramo) {
  document.querySelectorAll("[data-tramo]").forEach((el) => el.classList.remove("active"));
  for (let i = 0; i < 20; i++) {
    const lid = `carrera-${carreraId}-tramo-${i}`;
    if (map.getLayer(lid)) map.setPaintProperty(lid, "line-opacity", i === indiceTramo ? 0.95 : 0);
  }
  const el = document.querySelector(`[data-carrera="${carreraId}"][data-tramo="${indiceTramo}"]`);
  if (el) el.classList.add("active");
}
/* Fin de resaltarTramo */

/* Oculta todas las rutas (al terminar su ventana, las calles se liberan). */
/* Inicio de ocultarCarreras */
export function ocultarCarreras(map, carreras) {
  for (const c of carreras) {
    const id = `carrera-${c.id}`;
    for (const lid of [`${id}-borde`, `${id}-linea`, ...(c.streets || []).map((_, i) => `${id}-tramo-${i}`)]) {
      if (map.getLayer(lid)) map.removeLayer(lid);
    }
    if (map.getSource(id)) map.removeSource(id);
    (c.streets || []).forEach((_, i) => {
      if (map.getSource(`${id}-tramo-${i}`)) map.removeSource(`${id}-tramo-${i}`);
    });
  }
}
/* Fin de ocultarCarreras */

/* Marcadores HTML de salida (A, verde) y meta (magenta). */
/* Inicio de crearPinSalidaMeta */
export function crearPinSalidaMeta(maplibre, map, carrera) {
  const coords = carrera.route?.coordinates || [];
  if (!tieneRuta(carrera) || !coords.length) return [];
  const salida = document.createElement("div");
  salida.className = "pin pin-salida"; salida.textContent = "A";
  salida.style.background = "#1D6A5E";
  const meta = document.createElement("div");
  meta.className = "pin pin-meta"; meta.textContent = "🏁";
  meta.style.background = "#E91E63";
  return [
    new maplibre.Marker({ element: salida }).setLngLat(coords[0]).addTo(map),
    new maplibre.Marker({ element: meta }).setLngLat(coords[coords.length - 1]).addTo(map),
  ];
}
/* Fin de crearPinSalidaMeta */
