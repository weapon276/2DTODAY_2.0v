/* app.js — 2DTODAY v2.0
   App estática, sin framework: lee eventos.json, lugares.json,
   carreras.json y publicidad.json, pinta el mapa MapLibre + OpenFreeMap
   con el estilo propio "2DTODAY" (js/map-style.js) y actualiza lista y
   pines con los filtros de fecha, categoría, buscador y geolocalización.
   Sin claves en el frontend: Ticketmaster se consulta por /api/ticketmaster
   (la key vive en Vercel) y el push por /api/push/* (js/push-client.js).
   Login futuro: solo placeholder local "Mi cuenta", sin backend (README). */
import { CATEGORIES, GROUPS, catOf } from "./categorias.js";
import { fetchLibertyStyle, to2dtodayStyle, to2dtodayDarkStyle } from "./map-style.js";
import { estadoCarrera, tieneRuta, distanciaTotalCarrera, pintarCarreras, resaltarTramo, crearPinSalidaMeta } from "./carreras.js";
import { activarAvisos, desactivarAvisos, enviarPrueba, estadoPush } from "./push-client.js";

const HOY = new Date();
const imgSegura = (u) => (u && /^https?:\/\//.test(u) && !/instagram|cdninstagram|fbcdn\.net/.test(u)) ? u : "";
const imgTag = (u, cls) => imgSegura(u) ? `<img ${cls ? `class="${cls}" ` : ""}src="${imgSegura(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
const fmtFecha = (f) => new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
const esHoy = (f) => f === HOY.toISOString().slice(0, 10);

let map, eventos = [], lugares = [], carreras = [], publicidad = [];
let filtroFecha = "hoy", filtroCat = "all", textoBusca = "", markers = [], raceMarkers = [];
let temaOscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
let baseStyle = null;

async function cargarDatos() {
  const [ev, lu, ca, pu] = await Promise.all([
    fetch("eventos.json").then((r) => r.json()),
    fetch("lugares.json").then((r) => r.json()),
    fetch("carreras.json").then((r) => r.json()).catch(() => []),
    fetch("publicidad.json").then((r) => r.json()).catch(() => []),
  ]);
  eventos = ev; lugares = lu; carreras = ca; publicidad = pu;
}

/* Filtros de fecha: hoy, mañana, fin de semana, 7 días, este mes. */
function pasaFecha(ev) {
  const d = new Date(`${ev.start_date}T12:00:00`);
  const hoy = new Date(HOY.getFullYear(), HOY.getMonth(), HOY.getDate());
  if (filtroFecha === "hoy") return ev.start_date === hoy.toISOString().slice(0, 10);
  if (filtroFecha === "manana") {
    const m = new Date(hoy); m.setDate(m.getDate() + 1);
    return ev.start_date === m.toISOString().slice(0, 10);
  }
  if (filtroFecha === "finde") {
    const dia = hoy.getDay(); // 0 dom, 6 sáb
    const sab = new Date(hoy); sab.setDate(hoy.getDate() + ((6 - dia + 7) % 7));
    const dom = new Date(sab); dom.setDate(sab.getDate() + 1);
    return ev.start_date >= sab.toISOString().slice(0, 10) && ev.start_date <= dom.toISOString().slice(0, 10);
  }
  if (filtroFecha === "7dias") {
    const fin = new Date(hoy); fin.setDate(fin.getDate() + 7);
    return ev.start_date >= hoy.toISOString().slice(0, 10) && ev.start_date <= fin.toISOString().slice(0, 10);
  }
  if (filtroFecha === "mes") return d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
  return true;
}

function visibles() {
  const q = textoBusca.trim().toLowerCase();
  let lista = eventos.filter((e) => pasaFecha(e));
  if (filtroCat === "carreras") {
    // El filtro Carreras muestra las carreras de carreras.json, no eventos.
    lista = carreras.map((c) => ({ ...c, _esCarrera: true }));
  } else if (filtroCat !== "all") {
    lista = lista.filter((e) => e.category === filtroCat);
  }
  if (q) lista = lista.filter((e) => `${e.name} ${e.venue_name} ${e.venue_city} ${e.categoryLabel}`.toLowerCase().includes(q));
  // Patrocinados primero, luego por fecha.
  return lista.sort((a, b) => (b.is_sponsored - a.is_sponsored) || (a.start_date + (a.start_time || "")).localeCompare(b.start_date + (b.start_time || "")));
}

function tarjeta(item) {
  const cat = catOf(item.category);
  const el = document.createElement("button");
  el.className = "card" + (item.is_sponsored ? " sponsored" : "");
  el.innerHTML = `
    ${imgTag(item.image_url)}
    <div class="card-body">
      <span class="card-date">${fmtFecha(item.start_date)} · ${item.start_time || ""}</span>
      <h3>${item.name}</h3>
      <div class="card-meta"><span class="ms">${cat.icon}</span>${item.venue_name || item.venue_city || ""}</div>
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
        <span class="badge" style="background:${cat.bg};color:${cat.color}">${cat.label}</span>
        ${item.is_sponsored ? `<span class="badge sponsored">Patrocinado</span>` : ""}
        ${esHoy(item.start_date) ? `<span class="badge today">Hoy</span>` : ""}
        ${item._esCarrera ? `<span class="badge" style="background:#FEE2E2;color:#DC2626">Carrera · ${distanciaTotalCarrera(item).toFixed(2)} km</span>` : ""}
      </div>
    </div>`;
  el.addEventListener("click", () => abrirModal(item));
  return el;
}

function renderLista() {
  const lista = visibles();
  const box = document.getElementById("list");
  box.innerHTML = "";
  document.getElementById("count").textContent = `${lista.length} ${lista.length === 1 ? "resultado" : "resultados"}`;
  // Anuncio patrocinado arriba, en el apartado de publicidad y en la lista.
  const ads = publicidad.filter((a) => a.active !== false && a.is_sponsored);
  for (const ad of ads) {
    const b = document.createElement("button");
    b.className = "ad-card";
    b.innerHTML = `<b>Anúnciate aquí</b><span>${ad.name}</span>`;
    b.addEventListener("click", () => abrirModalPublicidad(ad));
    box.appendChild(b);
  }
  if (!lista.length) {
    box.insertAdjacentHTML("beforeend", `<p style="color:var(--text-2)">No hay resultados con esos filtros. Prueba otra fecha o categoría.</p>`);
  }
  for (const item of lista) box.appendChild(tarjeta(item));
  renderPines(lista);
}

function renderPines(lista) {
  markers.forEach((m) => m.remove()); markers = [];
  raceMarkers.forEach((m) => m.remove()); raceMarkers = [];
  if (!map) return;
  for (const item of lista.slice(0, 300)) {
    const cat = catOf(item.category);
    const el = document.createElement("div");
    el.className = "pin" + (esHoy(item.start_date) ? " today" : "") + (item.is_sponsored ? " sponsored" : "");
    el.style.background = item.is_sponsored ? "#EAB308" : (item.color || cat.color);
    el.style.color = item.is_sponsored ? "#EAB308" : (item.color || cat.color);
    el.innerHTML = `<span class="ms">${cat.icon}</span>`;
    el.addEventListener("click", () => abrirModal(item));
    if (!Number.isFinite(+item.longitude) || !Number.isFinite(+item.latitude)) continue;
    markers.push(new maplibregl.Marker({ element: el }).setLngLat([+item.longitude, +item.latitude]).addTo(map));
  }
  // Lugares permanentes (solo cuando no hay filtro de fecha estricto o se pide).
  if (filtroCat === "all" || filtroCat === "carreras") {
    for (const l of lugares.slice(0, 200)) {
      if (filtroCat !== "all" && filtroCat !== "carreras") continue;
      const cat = catOf(l.category);
      const el = document.createElement("div");
      el.className = "pin lugar"; el.style.background = cat.color;
      el.innerHTML = `<span class="ms">${cat.icon}</span>`;
      el.addEventListener("click", () => abrirModal(l));
      if (!Number.isFinite(+l.longitude) || !Number.isFinite(+l.latitude)) continue;
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([+l.longitude, +l.latitude]).addTo(map));
    }
  }
  // Rutas de carrera: solo en su ventana de tiempo.
  for (const c of carreras) {
    if (filtroCat !== "all" && filtroCat !== "carreras") continue;
    if (tieneRuta(c)) raceMarkers.push(...crearPinSalidaMeta(maplibregl, map, c));
  }
  pintarCarreras(map, carreras);
}

/* Modal de evento / lugar / carrera. */
function abrirModal(item) {
  const cat = catOf(item.category);
  const esCarrera = !!item._esCarrera || !!item.route;
  const estado = esCarrera ? estadoCarrera(item) : "";
  const aud = item.audience ? Object.entries(item.audience).filter(([, v]) => v).map(([k]) => k).join(", ") : "";
  const acc = item.accessibility ? Object.entries(item.accessibility).filter(([, v]) => v).map(([k]) => k).join(", ") : "";
  const ruta = item.url ? `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}` : "";
  const waze = `https://waze.com/ul?ll=${item.latitude},${item.longitude}&navigate=yes`;
  let tramos = "";
  if (esCarrera && (item.streets || []).length) {
    tramos = `<h3>Recorrido calle por calle</h3>
      <p><b>De:</b> ${item.start_street}<br><b>A:</b> ${item.end_street}</p>
      <p>Distancia total calculada: <b>${distanciaTotalCarrera(item).toFixed(2)} km</b> · Estado: <b>${estado}</b></p>
      <div class="route-segments">${item.streets.map((t, i) => `
        <button class="route-seg" data-carrera="${item.id}" data-tramo="${i}">
          <b>${t.name}</b><span>${t.from} → ${t.to} · ${t.distance_km} km · cierre ${t.closure_start}–${t.closure_end}</span>
        </button>`).join("")}</div>`;
  } else if (esCarrera) {
    tramos = `<h3>Recorrido</h3><p>Recorrido por calles <b>por confirmar</b>: el organizador no lo ha publicado. Salida y meta en ${item.venue_name}. En cuanto se publique, se captura en carreras.json y la ruta se pinta en el mapa.</p>`;
  }
  mostrarModal(`
    ${imgTag(item.image_url, "hero")}
    <div class="modal-body">
      <span class="badge" style="background:${cat.bg};color:${cat.color}">${cat.label}</span>
      ${item.is_sponsored ? `<span class="badge sponsored">Patrocinado</span>` : ""}
      ${estado ? `<span class="badge today">${estado}</span>` : ""}
      <h2>${item.name}</h2>
      <div class="detail-row"><span class="ms">calendar_month</span><span>${fmtFecha(item.start_date)} · ${item.start_time || ""}${item.end_time ? ` – ${item.end_time}` : ""}</span></div>
      <div class="detail-row"><span class="ms">location_on</span><span>${item.venue_name || ""} · ${item.venue_city || ""}</span></div>
      ${aud ? `<div class="detail-row"><span class="ms">group</span><span>Audiencia: ${aud}</span></div>` : ""}
      ${acc ? `<div class="detail-row"><span class="ms">accessible</span><span>Accesibilidad: ${acc}</span></div>` : ""}
      <p>${item.summary || "Sin descripción publicada por la fuente."}</p>
      ${tramos}
      <div class="modal-actions">
        ${item.url ? `<a class="btn primary" href="${item.url}" target="_blank" rel="noopener"><span class="ms">confirmation_number</span>Boletos / Más info</a>` : ""}
        ${ruta ? `<a class="btn" href="${ruta}" target="_blank" rel="noopener"><span class="ms">directions</span>Google Maps</a>` : ""}
        ${ruta ? `<a class="btn" href="${waze}" target="_blank" rel="noopener"><span class="ms">navigation</span>Waze</a>` : ""}
        <button class="btn" data-avisar="${item.id}"><span class="ms">notifications</span>Avísame</button>
        <button class="btn" data-compartir="${item.id}"><span class="ms">share</span>Compartir</button>
      </div>
    </div>`);
  document.querySelectorAll(".route-seg").forEach((b) => b.addEventListener("click", () => {
    resaltarTramo(map, b.dataset.carrera, +b.dataset.tramo);
    toast("Tramo resaltado en amarillo en el mapa");
  }));
  const avisar = document.querySelector("[data-avisar]");
  if (avisar) avisar.addEventListener("click", async () => {
    const r = await activarAvisos(avisar.dataset.avisar);
    toast(r.ok ? "Aviso activado para este evento" : (r.error || "No se pudo activar el aviso"));
  });
  const comp = document.querySelector("[data-compartir]");
  if (comp) comp.addEventListener("click", async () => {
    const url = `${location.origin}/?openEvent=${comp.dataset.compartir}`;
    try { await navigator.clipboard.writeText(url); toast("Enlace copiado"); }
    catch { toast(url); }
  });
}

function abrirModalPublicidad(ad) {
  mostrarModal(`<div class="modal-body">
    <span class="badge sponsored">Publicidad</span>
    <h2>${ad.name}</h2><p>${ad.summary || ""}</p>
    <p><b>Contacto:</b> ${ad.contact || "contacto@2dtoday.com.mx"}</p>
    <div class="modal-actions">
      <button class="btn gold" id="btn-anunciate"><span class="ms">campaign</span>Quiero anunciarme</button>
      <button class="btn" id="btn-cerrar-modal">Cerrar</button>
    </div></div>`);
  document.getElementById("btn-anunciate").addEventListener("click", () => {
    window.open("mailto:contacto@2dtoday.com.mx?subject=Quiero%20anunciarme%20en%202DTODAY", "_blank");
  });
  document.getElementById("btn-cerrar-modal").addEventListener("click", cerrarModal);
}

function mostrarModal(html) {
  const back = document.getElementById("modal-backdrop");
  back.querySelector(".modal").innerHTML = `<button class="icon-btn modal-close" id="modal-close" aria-label="Cerrar"><span class="ms">close</span></button>` + html;
  back.classList.add("open");
  document.getElementById("modal-close").addEventListener("click", cerrarModal);
}
function cerrarModal() { document.getElementById("modal-backdrop").classList.remove("open"); }

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3000);
}

async function iniciarMapa() {
  baseStyle = await fetchLibertyStyle();
  map = new maplibregl.Map({
    container: "map",
    style: temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle),
    center: [-103.3475, 20.6767], zoom: 12, minZoom: 7,
    maxBounds: [[-105.7, 18.9], [-101.5, 22.8]], // todo Jalisco
    attributionControl: true,
  });
  map.addControl(new maplibregl.NavigationControl(), "bottom-right");
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "bottom-right");
  map.on("load", () => renderLista());
  // Revisa cada minuto si una carrera terminó: se oculta su ruta.
  setInterval(() => { if (map) pintarCarreras(map, carreras); }, 60000);
}

function renderCategorias() {
  const box = document.getElementById("cat-groups");
  box.innerHTML = "";
  for (const g of GROUPS) {
    const items = Object.entries(CATEGORIES).filter(([, c]) => c.group === g);
    for (const [key, c] of items) {
      const b = document.createElement("button");
      b.className = "cat-pill" + (filtroCat === key ? " active" : "");
      b.style.background = filtroCat === key ? c.color : "";
      b.innerHTML = `<span class="ms" style="color:${filtroCat === key ? "#fff" : c.color}">${c.icon}</span>${c.label}`;
      b.addEventListener("click", () => { filtroCat = key; renderCategorias(); renderLista(); });
      box.appendChild(b);
    }
  }
}

async function init() {
  await cargarDatos();
  renderCategorias();
  // Filtros de fecha
  document.querySelectorAll("[data-fecha]").forEach((b) => b.addEventListener("click", () => {
    filtroFecha = b.dataset.fecha;
    document.querySelectorAll("[data-fecha]").forEach((x) => x.classList.toggle("active", x === b));
    renderLista();
  }));
  document.getElementById("buscador").addEventListener("input", (e) => { textoBusca = e.target.value; renderLista(); });
  document.getElementById("btn-gps").addEventListener("click", () => {
    if (!navigator.geolocation) return toast("Tu dispositivo no tiene geolocalización");
    navigator.geolocation.getCurrentPosition((p) => {
      map.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 });
      toast("Te ubicamos en el mapa");
    }, () => toast("No se pudo obtener tu ubicación"));
  });
  document.getElementById("btn-jalisco").addEventListener("click", () => map.flyTo({ center: [-103.5, 20.9], zoom: 7.5 }));
  document.getElementById("btn-gdl").addEventListener("click", () => map.flyTo({ center: [-103.3475, 20.6767], zoom: 12 }));
  document.getElementById("btn-tema").addEventListener("click", () => {
    temaOscuro = !temaOscuro;
    document.documentElement.dataset.theme = temaOscuro ? "dark" : "light";
    if (map && baseStyle) {
      map.setStyle(temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle));
      map.once("styledata", () => renderLista());
    }
  });
  document.getElementById("btn-avisos").addEventListener("click", async () => {
    const estado = await estadoPush();
    if (estado === "activo") { await desactivarAvisos(); toast("Avisos desactivados"); }
    else { const r = await activarAvisos(); toast(r.ok ? "Avisos activados" : (r.error || "No se pudo activar")); }
  });
  document.getElementById("btn-prueba-push").addEventListener("click", async () => {
    toast((await enviarPrueba()) ? "Prueba enviada, revisa tus notificaciones" : "Falta configurar VAPID en Vercel (ver README)");
  });
  document.getElementById("btn-ayuda").addEventListener("click", () => mostrarModal(`<div class="modal-body">
    <h2>Ayuda e instalar la app</h2>
    <p>2DTODAY es una PWA: en Android usa "Instalar app" desde el menú del navegador; en iPhone, Compartir &gt; "Añadir a pantalla de inicio". Funciona en celular, tablet y computadora.</p>
    <p>Usa el buscador, los filtros de fecha y las categorías. Toca un pin para ver el detalle y "Avísame" para recibir un aviso antes del evento.</p>
    <div class="modal-actions"><button class="btn primary" onclick="document.getElementById('modal-backdrop').classList.remove('open')">Entendido</button></div></div>`));
  document.getElementById("btn-cuenta").addEventListener("click", () => mostrarModal(`<div class="modal-body">
    <h2>Mi cuenta</h2>
    <p>El registro y login llegan en una fase futura (ver README, "Fase futura: registro/login"). Por ahora tus avisos y favoritos se guardan solo en este dispositivo.</p>
    <div class="modal-actions"><button class="btn primary" onclick="document.getElementById('modal-backdrop').classList.remove('open')">Entendido</button></div></div>`));
  document.getElementById("panel-head").addEventListener("click", () => {
    if (window.innerWidth < 768) document.getElementById("panel").classList.toggle("expanded");
  });
  document.getElementById("modal-backdrop").addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") cerrarModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarModal(); });
  // Abrir un evento/carrera desde ?openEvent=<id> (notificaciones push y SEO).
  const params = new URLSearchParams(location.search);
  const openId = params.get("openEvent") || params.get("openPlace");
  if (openId) {
    const item = eventos.find((e) => e.id === openId) || carreras.find((c) => c.id === openId) || lugares.find((l) => l.id === openId);
    if (item) setTimeout(() => abrirModal({ ...item, _esCarrera: !!item.route }), 800);
  }
  document.documentElement.dataset.theme = temaOscuro ? "dark" : "light";
  await iniciarMapa();
  renderLista();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  setTimeout(() => document.getElementById("splash").classList.add("hide"), 900);
}

init();
