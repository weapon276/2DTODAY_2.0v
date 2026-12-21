/* carreras.js — 2DTODAY v2.0
   Carreras: se leen de carreras.json igual que eventos.json / lugares.json.
   La ruta se pinta siguiendo la geometría real calle por calle (GeoJSON
   LineString, giro por giro en las esquinas), nunca como línea recta A→B.
   - Antes de empezar: línea punteada gris/verde.
   - En curso: relleno magenta #E91E63 con borde blanco.
   - Tramo seleccionado (al tocarlo en la lista o en el mapa): amarillo #F5B027.
   - Pin A verde #1D6A5E en la salida, pin de meta magenta en la llegada.
   - La ruta real solo se muestra en su ventana de tiempo (start → end);
     fuera de ella se oculta y las calles se "liberan". La carrera de
     EJEMPLO/DEMO se muestra siempre como Próxima (punteada) para poder
     ver cómo se pinta, claramente etiquetada demo.
   - Si route_status es "por confirmar", NO se pinta ruta: solo el pin
     del recinto. Nunca se inventa una ruta. */


/* Inicio de esCarreraDemo */
// Ejemplo/demo: se detecta por route_status, id o nombre. Nunca caduca
// en pantalla: siempre se pinta como Próxima para revisar el trazado.
export function esCarreraDemo(carrera) {
  const texto = `${carrera?.route_status || ""} ${carrera?.id || ""} ${carrera?.name || ""}`.toLowerCase();
  return /ejemplo|demo/.test(texto);
}
/* Fin de esCarreraDemo */

/* Inicio de coordenadasRutaValidas */
// Solo pares [lng, lat] numéricos finitos dentro de México. Un null,
// "" o texto jamás llega a MapLibre (eso disparaba "Expected value to
// be of type number, but found null instead").
export function coordenadasRutaValidas(coordenadas) {
  if (!Array.isArray(coordenadas)) return [];
  const validas = [];
  for (const par of coordenadas) {
    if (!Array.isArray(par) || par.length < 2) continue;
    if (par[0] === null || par[1] === null || par[0] === "" || par[1] === "") continue;
    const lng = Number(par[0]), lat = Number(par[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    if (lng < -119 || lng > -86 || lat < 14 || lat > 33) continue;
    validas.push([lng, lat]);
  }
  return validas;
}
/* Fin de coordenadasRutaValidas */

/* Inicio de estadoCarrera */
export function estadoCarrera(carrera, ahora = new Date()) {
  if (esCarreraDemo(carrera)) return "Próxima"; // demo: siempre visible, punteada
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
  const coords = coordenadasRutaValidas(carrera?.route?.coordinates);
  return (carrera?.route_status || "").toLowerCase() !== "por confirmar" && coords.length >= 2;
}
/* Fin de tieneRuta */

/* Distancia real (Haversine) de una geometría, en km. */
/* Inicio de distanciaKm */
export function distanciaKm(coordenadas) {
  const coords = coordenadasRutaValidas(coordenadas);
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


/* Inicio de capaAntesDeEtiquetas */
// v21: la ruta va DEBAJO de las etiquetas del mapa base y de los
// pines HTML: primero se ve el evento (pin/detalle), la ruta después.
// Devuelve el id de la primera capa symbol (etiquetas) para insertar
// las capas de ruta antes de ella; sin etiquetas, undefined (arriba).
export function capaAntesDeEtiquetas(map) {
  try {
    const capas = map.getStyle?.()?.layers || [];
    const etiqueta = capas.find((l) => l.type === "symbol");
    return etiqueta?.id;
  } catch (e) { return undefined; }
}
/* Fin de capaAntesDeEtiquetas */

/* Pinta las rutas activas en el mapa, bajo etiquetas y pines. */
/* Inicio de pintarCarreras */
export function pintarCarreras(map, carreras, ahora = new Date()) {
  if (!map || typeof map.isStyleLoaded === "function" && !map.isStyleLoaded()) return [];
  const capas = [];
  for (const c of carreras) {
    if (!tieneRuta(c) || !carreraActiva(c, ahora)) continue;
    const estado = estadoCarrera(c, ahora);
    const id = `carrera-${c.id}`;
    const coordenadas = coordenadasRutaValidas(c.route?.coordinates);
    if (coordenadas.length < 2) continue;
    const geo = { type: "Feature",
      geometry: { type: "LineString", coordinates: coordenadas },
      properties: { id: String(c.id || ""), name: String(c.name || "") } };
    try {
      if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: geo });
      else map.getSource(id).setData(geo);
    } catch (e) { return capas; }
    // Borde blanco (calle completa) + relleno según estado, insertados
    // bajo las etiquetas: el pin del evento siempre se ve primero.
    try {
      const enCurso = estado === "En curso";
      const antesDe = capaAntesDeEtiquetas(map);
      if (!map.getLayer(`${id}-borde`)) {
        map.addLayer({ id: `${id}-borde`, type: "line", source: id,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#FFFFFF", "line-width": 10, "line-opacity": 0.9 } }, antesDe);
      } else if (antesDe) map.moveLayer(`${id}-borde`, antesDe);
      if (!map.getLayer(`${id}-linea`)) {
        map.addLayer({ id: `${id}-linea`, type: "line", source: id,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": enCurso ? "#E91E63" : "#1D6A5E",
                   "line-width": 6,
                   "line-dasharray": enCurso ? [1, 0] : [2, 2] } }, antesDe);
      } else {
        if (antesDe) map.moveLayer(`${id}-linea`, antesDe);
        // Valores siempre numéricos/constantes, nunca null.
        map.setPaintProperty(`${id}-linea`, "line-color", enCurso ? "#E91E63" : "#1D6A5E");
        map.setPaintProperty(`${id}-linea`, "line-width", 6);
        map.setPaintProperty(`${id}-linea`, "line-dasharray", enCurso ? [1, 0] : [2, 2]);
      }
    } catch (e) { continue; }
    capas.push(id);
    // Tramos: una capa por tramo para poder seleccionarlo en amarillo.
    (c.streets || []).forEach((t, i) => {
      const tid = `${id}-tramo-${i}`;
      const coordenadasTramo = coordenadasRutaValidas(t?.coordinates);
      if (coordenadasTramo.length < 2) return; // tramo sin geometría válida: no se crea capa
      const tgeo = { type: "Feature", geometry: { type: "LineString", coordinates: coordenadasTramo },
        properties: { carrera: String(c.id || ""), tramo: i, name: String(t?.name || "") } };
      try {
        if (!map.getSource(tid)) map.addSource(tid, { type: "geojson", data: tgeo });
        else map.getSource(tid).setData(tgeo);
        if (!map.getLayer(tid)) {
          map.addLayer({ id: tid, type: "line", source: tid,
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#F5B027", "line-width": 8, "line-opacity": 0 } },
            capaAntesDeEtiquetas(map));
        }
      } catch (e) { /* un tramo malo no tumba las demás carreras */ }
    });
  }
  return capas;
}
/* Fin de pintarCarreras */

/* Resalta un tramo en amarillo #F5B027 y apaga los demás de esa carrera. */
/* Inicio de resaltarTramo */
export function resaltarTramo(map, carreraId, indiceTramo) {
  if (!map || typeof map.getLayer !== "function") return;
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
  if (!map || typeof map.getLayer !== "function") return;
  for (const c of carreras || []) {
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

/* Marcadores HTML de salida (A, verde) y meta (magenta), encima de la
   ruta: tocarlos abre primero el detalle de la carrera (alAbrir). */
/* Inicio de crearPinSalidaMeta */
export function crearPinSalidaMeta(maplibre, map, carrera, alAbrir) {
  const coords = coordenadasRutaValidas(carrera?.route?.coordinates);
  if (!tieneRuta(carrera) || coords.length < 2) return [];
  const salida = document.createElement("div");
  salida.className = "pin pin-salida"; salida.textContent = "A";
  salida.style.background = "#1D6A5E";
  const meta = document.createElement("div");
  meta.className = "pin pin-meta"; meta.textContent = "🏁";
  meta.style.background = "#E91E63";
  for (const el of [salida, meta]) {
    el.style.zIndex = "30";
    el.title = carrera.name || "";
    if (typeof alAbrir === "function") {
      el.style.cursor = "pointer";
      el.addEventListener("click", (e) => { e.stopPropagation(); alAbrir(carrera); });
    }
  }
  // v22: anchor centro y offset 0, como el resto de pines; la raíz no
  // lleva transform propio (la forma vive en .pin-cuerpo, ver app.js).
  for (const el of [salida, meta]) {
    const cuerpo = document.createElement("span");
    cuerpo.className = "pin-cuerpo";
    cuerpo.textContent = el.textContent;
    if (el.style.background) { cuerpo.style.background = el.style.background; el.style.background = "transparent"; }
    el.textContent = "";
    el.appendChild(cuerpo);
  }
  const opciones = { anchor: "center", offset: [0, 0], pitchAlignment: "viewport", rotationAlignment: "viewport" };
  return [
    new maplibre.Marker({ element: salida, ...opciones }).setLngLat(coords[0]).addTo(map),
    new maplibre.Marker({ element: meta, ...opciones }).setLngLat(coords[coords.length - 1]).addTo(map),
  ];
}
/* Fin de crearPinSalidaMeta */
