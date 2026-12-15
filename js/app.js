/* app.js — 2DTODAY v2.0 FINAL FUSIONADA
   Fusión sin quitar nada:
   - v2 que le gustó a Alan: MapLibre + OpenFreeMap estilo propio 2DTODAY,
     iconos Material Symbols por categoría, paleta exacta, pines dinámicos,
     carreras.json calle por calle, publicidad patrocinada, SEO/PWA,
     push en Vercel (api/push/*) SIN Cloudflare, rutas relativas (Laragon).
   - Original 2dtoday.com.mx restaurado exacto: sidebar-top centrada,
     botones del header, categorías, toggleEscapaditas(), toggleHelpPanel(),
     toggleDateFilterPanel(event) con calendario de rango, días festivos
     dinámicos (js/festivos.js), modales como la imagen (hero, corazón
     blanco, X negra, Cómo llegar/Compartir, AUDIENCIA, ACCESIBILIDAD,
     Más Detalles verde), iconos de audiencia (js/audiencia.js) y
     favoritos (localStorage 2dtoday_favorites_v1, pines rojos #E11D48).
   Favoritos corregido: se eliminó la URL del Worker de Cloudflare;
   al agregar a favorito la suscripción push va a api/push/subscribe
   (js/push-client.js). En Laragon/local sin VAPID avisa con toast y
   el favorito se guarda igual. Sin claves en el frontend. */
import { CATEGORIES, GROUPS, catOf } from "./categorias.js";
import { fetchLibertyStyle, to2dtodayStyle, to2dtodayDarkStyle } from "./map-style.js";
import { estadoCarrera, tieneRuta, distanciaTotalCarrera, pintarCarreras, resaltarTramo, crearPinSalidaMeta } from "./carreras.js";
import { activarAvisos, desactivarAvisos, enviarPrueba, estadoPush } from "./push-client.js";
import { detectFestiveTheme, applyFestiveTheme, setFestiveLang } from "./festivos.js";
import { AGE_CATEGORIES, ACCESSIBILITY_CATEGORIES, detectEventAudiences, detectEventAccessibility, buildIconRow } from "./audiencia.js";

const ESCAPADITAS_ENABLED = false; // ← Cambia a true para activar Escapaditas (como el original)
const FAVORITES_KEY = '2dtoday_favorites_v1';
const NOTIF_LOG_KEY = '2dtoday_notif_log_v1';
const NOTIF_SETTINGS_KEY = '2dtoday_notif_settings_v1';
const CITIES = [
  { id: 'gdl', name: 'Guadalajara', active: true, center: { lat: 20.6736, lng: -103.3440 } },
  { id: 'mty', name: 'Monterrey', active: false, center: { lat: 25.6866, lng: -100.3161 } },
  { id: 'cdmx', name: 'Ciudad de México', active: false, center: { lat: 19.4326, lng: -99.1332 } },
  { id: 'edomex', name: 'Estado de México', active: false, center: { lat: 19.2826, lng: -99.6557 } }
];
let currentCity = CITIES[0];
let currentLang = 'es';
const MONTH_NAMES_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const HOY = new Date();
const imgSegura = (u) => (u && /^https?:\/\//.test(u) && !/instagram|cdninstagram|fbcdn\.net/.test(u)) ? u : "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtFecha = (f) => f ? new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" }) : "";
const keyDe = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const esHoy = (f) => f === keyDe(new Date());
const toDateOnly = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dateToKey = keyDe;
const keyToDate = (k) => new Date(`${k}T12:00:00`);

let map, eventos = [], lugares = [], carreras = [], publicidad = [], escapadas = [], rutasComida = [];
let filtroFecha = "hoy", filtroCat = "all", textoBusca = "", markers = [], raceMarkers = [];
let temaOscuro = false; // Alan: siempre claro al abrir; oscuro solo con el botón de tema.
let baseStyle = null, currentOpenEvent = null, routeTarget = null;
let favorites = [], showingOnlyFavorites = false;
let rangeStart = null, rangeEnd = null, calViewDate = new Date();
let pendingFiltroFecha = null, pendingRangeStart = null, pendingRangeEnd = null, calendarOpen = false;
let deferredInstallPrompt = null;

async function cargarDatos() {
  const [ev, lu, ca, pu, es, rc] = await Promise.all([
    fetch("eventos.json").then((r) => r.json()),
    fetch("lugares.json").then((r) => r.json()),
    fetch("carreras.json").then((r) => r.json()).catch(() => []),
    fetch("publicidad.json").then((r) => r.json()).catch(() => []),
    fetch("escapadas.json").then((r) => r.json()).catch(() => []),
    fetch("rutas-de-comida.json").then((r) => r.json()).catch(() => []),
  ]);
  eventos = ev; lugares = lu; carreras = ca; publicidad = pu;
  escapadas = Array.isArray(es) ? es : []; rutasComida = Array.isArray(rc) ? rc : [];
}

/* ---------- Toast (original: toastContainer; v2: #toast) ---------- */
function showToast(a, b) {
  const msg = b && a !== 'info' && a !== 'link' ? a : (b || a);
  const icon = b && a !== 'info' && a !== 'link' ? b : (a === 'link' ? 'link' : 'info');
  const cont = document.getElementById('toastContainer');
  if (cont) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="ms">${esc(icon)}</span><span>${esc(msg)}</span>`;
    cont.appendChild(el);
    setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 350); }, 3000);
  }
  const t = document.getElementById("toast");
  if (t) { t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 3000); }
}
const toast = (msg) => showToast(msg, 'info');

/* ---------- Favoritos (original exacto, push corregido sin Cloudflare) ---------- */
function loadFavorites() {
  try { favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); if (!Array.isArray(favorites)) favorites = []; }
  catch (e) { favorites = []; }
}
function saveFavorites() { try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch (e) {} }
function isFavorite(id) { return favorites.some(f => String(f.id) === String(id)); }
function getEventStartDate(event) {
  const f = event.start_date || event.date; if (!f) return null;
  const d = new Date(`${f}T${event.start_time || event.time || '12:00'}:00-06:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
function updateFavoriteUI(id, active) {
  document.querySelectorAll(`[data-fav-id="${CSS.escape(String(id))}"]`).forEach(el => {
    el.classList.toggle('active', active);
    const icon = el.querySelector('.ms');
    if (icon) icon.textContent = active ? 'favorite' : 'favorite_border';
  });
}
async function requestNotificationPermissionOnce() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const s = JSON.parse(localStorage.getItem(NOTIF_SETTINGS_KEY) || '{}');
    if (s.permissionAsked) return false;
    s.permissionAsked = true; localStorage.setItem(NOTIF_SETTINGS_KEY, JSON.stringify(s));
  } catch (e) {}
  try { return (await Notification.requestPermission()) === 'granted'; } catch (e) { return false; }
}
function scheduleNotificationsForFavorite(rec) {
  try {
    const log = JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) || '{}');
    log[rec.id] = { title: rec.title, dateISO: rec.dateISO, scheduledAt: new Date().toISOString() };
    localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(log));
  } catch (e) {}
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SCHEDULE_FAVORITES', favorites });
  }
}
/* Push de favorito: Vercel api/push/subscribe, NUNCA Cloudflare */
async function subscribeAndSchedulePush(event) {
  const r = await activarAvisos(String(event.id));
  if (!r.ok) toast(r.error || 'Favorito guardado. Push no disponible aquí.');
  return r;
}
function toggleFavorite(event) {
  const id = String(event.id ?? event.slug ?? event.name ?? event.title);
  const idx = favorites.findIndex(f => String(f.id) === id);
  if (idx >= 0) {
    favorites.splice(idx, 1); saveFavorites(); updateFavoriteUI(id, false);
    showToast('Eliminado de favoritos', 'favorite_border');
    if (showingOnlyFavorites) renderLista();
  } else {
    const startDate = getEventStartDate(event);
    const rec = {
      id, title: event.title || event.name || 'Evento',
      dateISO: startDate ? startDate.toISOString() : null,
      venue: event.venue_name || event.venue || '',
      lat: event.latitude ?? event.lat ?? null, lng: event.longitude ?? event.lng ?? null,
      url: event.url || '', eventData: event
    };
    favorites.push(rec); saveFavorites(); updateFavoriteUI(id, true);
    showToast('Agregado a favoritos ❤️', 'favorite');
    requestNotificationPermissionOnce().then(() => {
      scheduleNotificationsForFavorite(rec);
      subscribeAndSchedulePush(event).catch(() => toast('Favorito guardado. Push no disponible aquí.'));
    });
  }
}
function buscarItem(id) {
  return eventos.find(e => String(e.id) === String(id)) || carreras.find(c => String(c.id) === String(id)) ||
    lugares.find(l => String(l.id) === String(id)) || publicidad.find(a => String(a.id) === String(id)) ||
    escapadas.find(a => String(a.id) === String(id)) || rutasComida.find(a => String(a.id) === String(id)) ||
    (favorites.find(f => String(f.id) === String(id)) || {}).eventData || null;
}
function toggleFavoriteById(id) {
  const item = buscarItem(id);
  if (item) { toggleFavorite(item); return; }
  const idx = favorites.findIndex(f => String(f.id) === String(id));
  if (idx >= 0) { favorites.splice(idx, 1); saveFavorites(); updateFavoriteUI(id, false); if (showingOnlyFavorites) renderLista(); }
}
function toggleFavoritesView() {
  showingOnlyFavorites = !showingOnlyFavorites;
  const btn = document.getElementById('favViewBtn');
  if (btn) btn.classList.toggle('active', showingOnlyFavorites);
  showToast(showingOnlyFavorites ? 'Mostrando solo favoritos' : 'Mostrando todos los eventos',
            showingOnlyFavorites ? 'favorite' : 'apps');
  renderLista();
}

/* ---------- Filtros de fecha: chips v2 + panel/calendario original ---------- */
function pasaFecha(ev) {
  if (!ev.start_date) return filtroFecha === 'all';
  const hoy = toDateOnly(new Date());
  if (filtroFecha === 'all') return true;
  if (filtroFecha === 'range') {
    if (rangeStart && ev.start_date < keyDe(rangeStart)) return false;
    if (rangeEnd && ev.start_date > keyDe(rangeEnd)) return false;
    return true;
  }
  if (filtroFecha === 'hoy' || filtroFecha === 'today') return ev.start_date === keyDe(hoy);
  if (filtroFecha === 'manana' || filtroFecha === 'tomorrow') {
    const m = new Date(hoy); m.setDate(m.getDate() + 1); return ev.start_date === keyDe(m);
  }
  if (filtroFecha === 'finde' || filtroFecha === 'this_weekend') {
    const dia = hoy.getDay(); const sab = new Date(hoy); sab.setDate(hoy.getDate() + ((6 - dia + 7) % 7));
    const dom = new Date(sab); dom.setDate(sab.getDate() + 1);
    return ev.start_date >= keyDe(sab) && ev.start_date <= keyDe(dom);
  }
  if (filtroFecha === '7dias') {
    const fin = new Date(hoy); fin.setDate(fin.getDate() + 7);
    return ev.start_date >= keyDe(hoy) && ev.start_date <= keyDe(fin);
  }
  if (filtroFecha === 'mes') {
    const d = keyToDate(ev.start_date);
    return d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
  }
  return true;
}
function syncChips() {
  const mapa = { today:'hoy', tomorrow:'manana', this_weekend:'finde' };
  const valor = calendarOpen && pendingFiltroFecha ? pendingFiltroFecha : filtroFecha;
  const activo = mapa[valor] || valor;
  document.querySelectorAll('[data-fecha]').forEach(x => x.classList.toggle('active', x.dataset.fecha === activo));
  document.querySelectorAll('.date-option').forEach(x => {
    const v = x.dataset.date;
    x.classList.toggle('active', v === valor || mapa[v] === activo || (v==='today'&&activo==='hoy') || (v==='tomorrow'&&activo==='manana') || (v==='this_weekend'&&activo==='finde'));
  });
}
function normalizarFecha(v){ return v==='today'?'hoy':v==='tomorrow'?'manana':v==='this_weekend'?'finde':v; }
function setDateFilter(v) {
  const valor = normalizarFecha(v);
  if (calendarOpen) {
    // Calendario abierto: SOLO se prepara la elección. No se aplica ni se
    // cierra hasta pulsar Done (closeDateFilterPanel).
    pendingFiltroFecha = valor;
    if (valor !== 'range') { pendingRangeStart = null; pendingRangeEnd = null; }
    syncChips(); renderCalendar(); return;
  }
  filtroFecha = valor;
  if (valor !== 'range') { rangeStart = null; rangeEnd = null; }
  syncChips(); renderCalendar(); renderLista();
}
function clearDateFilter() {
  if (calendarOpen) { pendingFiltroFecha='all'; pendingRangeStart=null; pendingRangeEnd=null; syncChips(); renderCalendar(); return; }
  rangeStart = null; rangeEnd = null; setDateFilter('all');
}
function toggleDateFilterPanel(event) {
  if (event) event.stopPropagation();
  const panel = document.getElementById('dateFilterPanel');
  if (!panel || calendarOpen) return; // abierto: solo Done (o ESC) lo cierra
  calendarOpen = true;
  pendingFiltroFecha = filtroFecha; pendingRangeStart = rangeStart; pendingRangeEnd = rangeEnd;
  panel.classList.add('open');
  calViewDate = pendingRangeStart ? new Date(pendingRangeStart) : new Date();
  renderCalendar(); syncChips(); closeSubmenu();
  document.getElementById('helpPanel')?.classList.remove('open');
}
function closeDateFilterPanel() {
  // Botón Done: aplica lo elegido y recién entonces cierra.
  if (calendarOpen && pendingFiltroFecha) {
    filtroFecha = pendingFiltroFecha; rangeStart = pendingRangeStart; rangeEnd = pendingRangeEnd;
  }
  calendarOpen = false; pendingFiltroFecha = null;
  document.getElementById('dateFilterPanel')?.classList.remove('open');
  syncChips(); renderCalendar(); renderLista();
}
function cancelDateFilterPanel() { // ESC: cierra sin aplicar
  calendarOpen = false; pendingFiltroFecha = null; pendingRangeStart = rangeStart; pendingRangeEnd = rangeEnd;
  document.getElementById('dateFilterPanel')?.classList.remove('open');
  syncChips(); renderCalendar();
}
function changeCalendarMonth(delta) {
  calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + delta, 1);
  renderCalendar();
}
function syncRangeDisplay() {
  const ini = calendarOpen ? pendingRangeStart : rangeStart;
  const fin = calendarOpen ? pendingRangeEnd : rangeEnd;
  const box = document.getElementById('selectedRangeDisplay');
  const hint = document.getElementById('calendarHint');
  if (box) {
    box.style.display = ini ? 'flex' : 'none';
    document.getElementById('rangeFromDisplay').textContent = ini ? fmtFecha(keyDe(ini)) : '—';
    document.getElementById('rangeToDisplay').textContent = fin ? fmtFecha(keyDe(fin)) : '—';
  }
  if (hint) hint.textContent = !ini ? 'Selecciona la fecha de inicio'
    : !fin ? 'Selecciona la fecha de fin' : 'Rango listo. Pulsa Done para aplicar.';
}
function renderCalendar() {
  const label = document.getElementById('calendarMonthLabel');
  const daysEl = document.getElementById('calendarDays');
  if (!daysEl || !label) return;
  const ini = calendarOpen ? pendingRangeStart : rangeStart;
  const fin = calendarOpen ? pendingRangeEnd : rangeEnd;
  const year = calViewDate.getFullYear(), month = calViewDate.getMonth();
  label.textContent = `${MONTH_NAMES_ES[month]} ${year}`;
  const today = toDateOnly(new Date());
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let html = '';
  for (let i = 0; i < firstWeekday; i++) html += `<button class="cal-day other-month" disabled></button>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d), key = keyDe(date);
    let cls = 'cal-day';
    if (key === keyDe(today)) cls += ' today';
    if (ini && fin) {
      const a = toDateOnly(ini).getTime(), b = toDateOnly(fin).getTime(), t = date.getTime();
      if (t === a && t === b) cls += ' range-start range-end';
      else if (t === a) cls += ' range-start';
      else if (t === b) cls += ' range-end';
      else if (t > a && t < b) cls += ' in-range';
    } else if (ini && key === keyDe(ini)) cls += ' range-start range-end';
    html += `<button class="${cls}" type="button" onclick="onCalendarDayClick('${key}')">${d}</button>`;
  }
  daysEl.innerHTML = html;
  syncRangeDisplay();
}
function onCalendarDayClick(key) {
  const date = keyToDate(key);
  if (!calendarOpen) { // uso directo sin panel: comportamiento anterior
    if (!rangeStart || (rangeStart && rangeEnd)) { rangeStart = date; rangeEnd = null; }
    else if (date < rangeStart) { rangeEnd = rangeStart; rangeStart = date; }
    else rangeEnd = date;
    filtroFecha = 'range'; syncChips(); renderCalendar(); renderLista(); return;
  }
  if (!pendingRangeStart || (pendingRangeStart && pendingRangeEnd)) { pendingRangeStart = date; pendingRangeEnd = null; }
  else if (date < pendingRangeStart) { pendingRangeEnd = pendingRangeStart; pendingRangeStart = date; }
  else pendingRangeEnd = date;
  pendingFiltroFecha = 'range'; syncChips(); renderCalendar();
  // Sin renderLista y sin cerrar: se aplica con Done.
}

/* ---------- Lista, tarjetas originales, pines v2 ---------- */
function visibles() {
  const q = textoBusca.trim().toLowerCase();
  if (showingOnlyFavorites) {
    return favorites.map(f => f.eventData || f).filter(Boolean)
      .filter(e => !q || `${e.name||e.title} ${e.venue_name||e.venue||''}`.toLowerCase().includes(q));
  }
  let lista = eventos.filter((e) => pasaFecha(e));
  if (filtroCat === "rutas_comida") lista = rutasComida.filter(r => r.active !== false).map(r => ({...r,_esRutaComida:true,category:'rutas_comida',venue_name:(r.stops||[]).map(x=>x.name).join(' → '),summary:r.summary||r.description||''}));
  else if (filtroCat === "carreras") lista = carreras.map((c) => ({ ...c, _esCarrera: true })).filter(pasaFecha);
  else if (filtroCat !== "all") lista = lista.filter((e) => e.category === filtroCat);
  if (q) lista = lista.filter((e) => `${e.name} ${e.venue_name} ${e.venue_city} ${e.categoryLabel}`.toLowerCase().includes(q));
  return lista.sort((a, b) => ((b.is_sponsored?1:0) - (a.is_sponsored?1:0)) ||
    ((a.start_date||'') + (a.start_time||'')).localeCompare((b.start_date||'') + (b.start_time||'')));
}
function tarjeta(item) {
  const cat = catOf(item.category);
  const el = document.createElement("article");
  el.className = "event-card card" + (item.is_sponsored ? " sponsored" : "");
  el.style.setProperty('--card-color', cat.color); el.style.setProperty('--card-bg', cat.bg);
  const favActive = isFavorite(item.id);
  const img = imgSegura(item.image_url);
  el.innerHTML = `
    <button class="fav-btn ${favActive ? 'active' : ''}" data-fav-id="${esc(item.id)}" aria-label="Favorito">
      <span class="ms">${favActive ? 'favorite' : 'favorite_border'}</span></button>
    <div class="event-photo" style="background:${cat.bg}">${img
      ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`
      : `<span class="placeholder ms">${cat.icon}</span>`}</div>
    <div class="event-body card-body">
      <div class="event-title">${esc(item.name || item.title)}</div>
      <div class="event-description">${esc(item.summary || item.description || '')}</div>
      ${buildIconRow(detectEventAudiences(item), detectEventAccessibility(item))}
      <div class="event-venue card-meta"><span class="ms">location_on</span>${esc(item.venue_name || item.venue || item.venue_city || '')}</div>
      <div class="event-footer" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px">
        <span class="badge" style="background:${cat.bg};color:${cat.color}"><span class="ms" style="font-size:14px">${cat.icon}</span>${cat.label}</span>
        ${item.is_sponsored ? `<span class="badge sponsored">Patrocinado</span>` : ""}
        ${esHoy(item.start_date) ? `<span class="badge today">Hoy</span>` : ""}
        ${item._esCarrera ? `<span class="badge" style="background:#FEE2E2;color:#DC2626">Carrera · ${distanciaTotalCarrera(item).toFixed(2)} km</span>` : ""}
        ${item._esRutaComida ? `<span class="badge" style="background:#FFEDD5;color:#9A3412">${(item.stops||[]).length} paradas · ${esc(item.cuisine||item.tipo||'comida')}</span>` : ""}
        <span class="event-date-info card-date">${esc(item.start_date || '')}${item.start_time ? ' · ' + esc(item.start_time) : ''}</span>
      </div>
      <div class="event-action-buttons" style="display:flex;gap:8px;margin-top:10px">
        <button class="event-action-btn route-btn btn" data-route="${esc(item.id)}"><span class="ms">directions</span> Cómo llegar</button>
        <button class="event-action-btn share-btn btn" data-share="${esc(item.id)}"><span class="ms">share</span> Compartir</button>
      </div>
    </div>`;
  el.addEventListener("click", () => openEventDetail(item));
  el.querySelector('.fav-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleFavoriteById(item.id); });
  el.querySelector('[data-route]').addEventListener('click', (e) => { e.stopPropagation(); openRoute(+item.latitude, +item.longitude, item.name); });
  el.querySelector('[data-share]').addEventListener('click', (e) => { e.stopPropagation(); shareEvent(item.id, item.name); });
  return el;
}
function renderLista() {
  const lista = visibles();
  const box = document.getElementById("list");
  if (!box) return;
  box.innerHTML = "";
  const count = document.getElementById("count");
  if (count) count.textContent = `${lista.length} ${lista.length === 1 ? "resultado" : "resultados"}`;
  if (!showingOnlyFavorites) {
    for (const ad of publicidad.filter((a) => a.active !== false && a.is_sponsored)) {
      const b = document.createElement("button");
      b.className = "ad-card";
      b.innerHTML = `<b>Anúnciate aquí</b><span>${esc(ad.name)}</span>`;
      b.addEventListener("click", () => abrirModalPublicidad(ad));
      box.appendChild(b);
    }
  }
  renderFooterAds();
  if (!lista.length) box.insertAdjacentHTML("beforeend",
    `<p style="color:var(--text-2)">${showingOnlyFavorites ? 'Aún no tienes favoritos. Toca el corazón en un evento.' : filtroCat==='rutas_comida' ? 'Todavía no hay rutas de comida publicadas. Cuando un restaurante, taquería o negocio de comida pague publicidad y se capture en rutas-de-comida.json, su ruta aparecerá aquí y en el mapa.' : 'No hay resultados con esos filtros. Prueba otra fecha o categoría.'}</p>`);
  for (const item of lista) box.appendChild(tarjeta(item));
  renderPines(lista);
}
function renderPines(lista) {
  markers.forEach((m) => m.remove()); markers = [];
  raceMarkers.forEach((m) => m.remove()); raceMarkers = [];
  if (!map) return;
  const favView = showingOnlyFavorites;
  for (const item of lista.slice(0, 300)) {
    if (!Number.isFinite(+item.longitude) || !Number.isFinite(+item.latitude)) continue;
    const cat = catOf(item.category);
    const el = document.createElement("div");
    el.className = "pin" + (esHoy(item.start_date) ? " today" : "") + (item.is_sponsored ? " sponsored" : "") + (favView ? " fav-pin" : "");
    el.style.background = favView ? "#E11D48" : item.is_sponsored ? "#EAB308" : (item.color || cat.color);
    el.style.color = favView ? "#E11D48" : item.is_sponsored ? "#EAB308" : (item.color || cat.color);
    el.innerHTML = `<span class="ms">${favView ? 'favorite' : cat.icon}</span>`;
    el.addEventListener("click", () => openEventDetail(item));
    markers.push(new maplibregl.Marker({ element: el }).setLngLat([+item.longitude, +item.latitude]).addTo(map));
  }
  if (!favView && (filtroCat === "all" || filtroCat === "carreras")) {
    for (const l of lugares.slice(0, 200)) {
      if (!Number.isFinite(+l.longitude) || !Number.isFinite(+l.latitude)) continue;
      const cat = catOf(l.category);
      const el = document.createElement("div");
      el.className = "pin lugar"; el.style.background = cat.color;
      el.innerHTML = `<span class="ms">${cat.icon}</span>`;
      el.addEventListener("click", () => openEventDetail(l));
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([+l.longitude, +l.latitude]).addTo(map));
    }
  }
  if (!favView) {
    // Publicidad pagada: pin dorado sí o sí, encima del resto.
    for (const ad of publicidad.filter(a => a.active !== false && a.is_sponsored && Number.isFinite(+a.latitude) && Number.isFinite(+a.longitude))) {
      const el = document.createElement("div");
      el.className = "pin sponsored sponsored-ad"; el.style.background = "#EAB308"; el.style.color = "#EAB308";
      el.title = `Patrocinado · ${ad.name}`;
      el.innerHTML = `<span class="ms">campaign</span><span class="pin-ad-label">Patrocinado</span>`;
      el.addEventListener("click", () => abrirModalPublicidad(ad));
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([+ad.longitude, +ad.latitude]).addTo(map));
    }
    pintarRutasComida();
  }
  if (!favView) for (const c of carreras) {
    if (filtroCat !== "all" && filtroCat !== "carreras") continue;
    if (tieneRuta(c)) raceMarkers.push(...crearPinSalidaMeta(maplibregl, map, c));
  }
  pintarCarreras(map, carreras);
}

function renderFooterAds() {
  const box = document.getElementById('footerAds'); if (!box) return;
  const ads = publicidad.filter(a => a.active !== false && a.is_sponsored);
  box.innerHTML = ads.map(ad => `<button type="button" class="footer-ad" data-footer-ad="${esc(ad.id)}"><span class="ms">campaign</span><span><b>Patrocinado</b> · ${esc(ad.name)}</span></button>`).join('');
  box.querySelectorAll('[data-footer-ad]').forEach(b => b.addEventListener('click', () => {
    const ad = publicidad.find(a => String(a.id) === b.dataset.footerAd); if (ad) abrirModalPublicidad(ad);
  }));
}
let foodRouteMarkers = [];
function pintarRutasComida() {
  foodRouteMarkers.forEach(m => m.remove()); foodRouteMarkers = [];
  if (!map || filtroCat !== 'rutas_comida') {
    if (map?.isStyleLoaded?.()) { try { if (map.getLayer('rutas-comida-linea')) map.removeLayer('rutas-comida-linea'); if (map.getSource('rutas-comida')) map.removeSource('rutas-comida'); } catch(e){} }
    return;
  }
  const features = [];
  for (const ruta of rutasComida.filter(r => r.active !== false)) {
    const stops = (ruta.stops || []).filter(x => Number.isFinite(+x.latitude) && Number.isFinite(+x.longitude));
    if (stops.length >= 2) features.push({type:'Feature',properties:{id:ruta.id,name:ruta.name},geometry:{type:'LineString',coordinates:stops.map(x=>[+x.longitude,+x.latitude])}});
    stops.forEach((stop,i) => {
      const el=document.createElement('div'); el.className='food-stop-pin'+(stop.is_sponsored?' sponsored':'');
      el.innerHTML=`<b>${i+1}</b>${stop.is_sponsored?'<span>Patrocinado</span>':''}`; el.title=stop.name||'';
      el.addEventListener('click',()=>openEventDetail({...stop,id:stop.id||`${ruta.id}-${i}`,category:'rutas_comida',venue_city:stop.venue_city||ruta.venue_city||'Guadalajara'}));
      foodRouteMarkers.push(new maplibregl.Marker({element:el}).setLngLat([+stop.longitude,+stop.latitude]).addTo(map));
    });
  }
  if (map.isStyleLoaded?.()) {
    try {
      const data={type:'FeatureCollection',features};
      if (map.getSource('rutas-comida')) map.getSource('rutas-comida').setData(data);
      else map.addSource('rutas-comida',{type:'geojson',data});
      if (!map.getLayer('rutas-comida-linea')) map.addLayer({id:'rutas-comida-linea',type:'line',source:'rutas-comida',paint:{'line-color':'#EA580C','line-width':5,'line-dasharray':[2,1.5]}});
    } catch(e) {}
  }
}

/* ---------- Modal de detalle EXACTO como la imagen/original ---------- */
function openEventDetail(item) {
  currentOpenEvent = item;
  const modal = document.getElementById('eventDetailModal');
  const hero = document.getElementById('eventDetailHero');
  const body = document.getElementById('eventDetailBody');
  const footer = document.getElementById('eventDetailFooter');
  const cat = catOf(item.category);
  const img = imgSegura(item.image_url || item.image);
  hero.innerHTML = img
    ? `<img src="${esc(img)}" alt="${esc(item.name || item.title || '')}" referrerpolicy="no-referrer" onerror="this.remove()">`
    : `<div class="hero-placeholder"><span class="ms">${cat.icon}</span></div>`;
  const favActive = isFavorite(item.id);
  hero.insertAdjacentHTML('beforeend', `
    <button class="fav-btn ${favActive ? 'active' : ''}" data-fav-id="${esc(item.id)}"
      style="top:8px;right:44px" aria-label="Favorito">
      <span class="ms">${favActive ? 'favorite' : 'favorite_border'}</span>
    </button>`);
  hero.querySelector('.fav-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleFavoriteById(item.id); });

  const audiences = detectEventAudiences(item);
  const accessibility = detectEventAccessibility(item);
  const esCarrera = !!item._esCarrera || !!item.route;
  let html = `<div class="event-detail-title">${esc(item.name || item.title || 'Evento')}</div>`;
  html += `<div class="event-detail-meta">`;
  if (item.venue_name || item.venue) html += `<div class="event-detail-meta-row"><span class="ms">location_on</span>
    <div><strong>${esc(item.venue_name || item.venue)}</strong>${item.venue_city ? '<br><span style="color:var(--text-3);font-size:12px">' + esc(item.venue_city) + '</span>' : ''}</div></div>`;
  if (item.start_date) html += `<div class="event-detail-meta-row"><span class="ms">calendar_today</span>
    <div><strong>${esc(item.start_date)}${item.start_time ? ' · ' + esc(item.start_time) : ''}${item.end_time ? ' – ' + esc(item.end_time) : ''}</strong></div></div>`;
  html += `</div>`;
  if (Number.isFinite(+item.latitude) && Number.isFinite(+item.longitude)) {
    html += `<div class="event-detail-actions-row">
      <button class="event-detail-action-btn route-btn" data-detail-route><span class="ms">directions</span> Cómo llegar</button>
      <button class="event-detail-action-btn share-btn" data-detail-share><span class="ms">share</span> Compartir</button>
    </div>`;
  }
  html += `<div class="event-detail-section-title">AUDIENCIA</div><div class="event-detail-icons">`;
  for (const [key, c] of Object.entries(AGE_CATEGORIES)) {
    const active = audiences[key];
    html += `<span class="icon-chip ${active ? 'active' : 'inactive'}" style="--chip-color:${c.color}" title="${esc(c.label)}${active ? '' : ' (no disponible)'}">${c.icon}</span>`;
  }
  html += `</div><div class="event-detail-section-title">ACCESIBILIDAD</div><div class="event-detail-icons">`;
  for (const [key, c] of Object.entries(ACCESSIBILITY_CATEGORIES)) {
    const active = accessibility[key];
    html += `<span class="icon-chip ${active ? 'active' : 'inactive'}" style="--chip-color:${c.color}" title="${esc(c.label)}${active ? '' : ' (no disponible)'}"><span class="ms">${c.icon}</span></span>`;
  }
  html += `</div>`;
  if (item.is_sponsored) html += `<p><span class="badge sponsored">Patrocinado${item.sponsor_name ? ' · ' + esc(item.sponsor_name) : ''}</span></p>`;
  html += `<div class="event-detail-section-title">DESCRIPCIÓN</div>
    <div class="event-detail-description">${esc(item.summary || item.description || 'Sin descripción publicada por la fuente.')}</div>`;
  if (esCarrera && (item.streets || []).length) {
    html += `<div class="event-detail-section-title">RECORRIDO CALLE POR CALLE</div>
      <p><b>De:</b> ${esc(item.start_street)}<br><b>A:</b> ${esc(item.end_street)}</p>
      <p>Distancia total calculada: <b>${distanciaTotalCarrera(item).toFixed(2)} km</b> · Estado: <b>${estadoCarrera(item)}</b></p>
      <div class="route-segments">${item.streets.map((t, i) => `
        <button class="route-seg" data-carrera="${esc(item.id)}" data-tramo="${i}">
          <b>${esc(t.name)}</b><span>${esc(t.from)} → ${esc(t.to)} · ${t.distance_km} km · cierre ${esc(t.closure_start)}–${esc(t.closure_end)}</span>
        </button>`).join("")}</div>`;
  } else if (esCarrera) {
    html += `<div class="event-detail-section-title">RECORRIDO</div>
      <p>Recorrido por calles <b>por confirmar</b>: el organizador no lo ha publicado. Salida y meta en ${esc(item.venue_name || '')}. En cuanto se publique, se captura en carreras.json y la ruta se pinta en el mapa.</p>`;
  }
  html += `<div class="modal-actions"><button class="btn" data-avisar="${esc(item.id)}"><span class="ms">notifications</span>Avísame</button></div>`;
  body.innerHTML = html;
  footer.innerHTML = item.url
    ? `<a href="${esc(item.url)}" target="_blank" rel="noopener" class="event-detail-cta"><span class="ms fill">confirmation_number</span><span>Más Detalles</span></a>`
    : `<button class="event-detail-cta disabled" disabled><span class="ms">link_off</span><span>Más Detalles</span></button>`;
  body.querySelector('[data-detail-route]')?.addEventListener('click', (e) => { e.stopPropagation(); openRoute(+item.latitude, +item.longitude, item.name); });
  body.querySelector('[data-detail-share]')?.addEventListener('click', (e) => { e.stopPropagation(); shareEvent(item.id, item.name); });
  body.querySelectorAll('.route-seg').forEach(b => b.addEventListener('click', () => {
    resaltarTramo(map, b.dataset.carrera, +b.dataset.tramo); toast('Tramo resaltado en amarillo en el mapa');
  }));
  body.querySelector('[data-avisar]')?.addEventListener('click', async () => {
    const r = await activarAvisos(String(item.id));
    toast(r.ok ? 'Aviso activado para este evento' : (r.error || 'No se pudo activar el aviso'));
  });
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}
const abrirModal = openEventDetail;
function openEventDetailById(id) { const item = buscarItem(id); if (item) openEventDetail({ ...item, _esCarrera: !!item.route }); }
function closeEventDetail() {
  document.getElementById('eventDetailModal')?.classList.remove('open');
  document.body.style.overflow = ''; currentOpenEvent = null;
}

/* ---------- Ruta / compartir (original) ---------- */
function openRoute(lat, lng, title) {
  routeTarget = { lat, lng, title };
  const sub = document.getElementById('routePickerSubtitle');
  if (sub) sub.textContent = title ? `Ruta a ${title}` : 'Elige tu app de navegación';
  const apple = document.getElementById('appleMapsOption');
  if (apple) apple.style.display = /iPhone|iPad|Mac/.test(navigator.userAgent) ? '' : 'none';
  document.getElementById('routePickerModal')?.classList.add('open');
}
function closeRoutePicker() { document.getElementById('routePickerModal')?.classList.remove('open'); }
function executeRoute(app) {
  if (!routeTarget) return closeRoutePicker();
  const { lat, lng } = routeTarget;
  const urls = {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    waze: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
    apple: `https://maps.apple.com/?daddr=${lat},${lng}`
  };
  window.open(urls[app] || urls.google, '_blank', 'noopener');
  closeRoutePicker();
}
async function shareEvent(id, title) {
  const url = `${location.origin}${location.pathname}?openEvent=${encodeURIComponent(id)}`;
  try {
    if (navigator.share) await navigator.share({ title: title || '2DTODAY', text: title || '', url });
    else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
  } catch (e) { if (e.name !== 'AbortError') toast(url); }
}

/* ---------- Sidebar, escapaditas, ayuda, overlay (original) ---------- */
const isDesktop = () => window.innerWidth >= 768;
const isSidebarOpen = () => document.getElementById('sidebar')?.classList.contains('open');
const isEscapaditasOpen = () => document.getElementById('sidebarRight')?.classList.contains('open');
function updateOverlay() {
  const abierta = isSidebarOpen();
  const show = (!isDesktop() && (abierta || isEscapaditasOpen()));
  document.getElementById('overlay')?.classList.toggle('show', !!show);
  document.body.classList.toggle('sidebar-open', !!abierta);
  document.body.classList.toggle('sidebar-closed', !abierta);
  document.getElementById('menuBtn')?.setAttribute('aria-expanded', String(!!abierta));
  const icon = document.getElementById('menuIcon'); if (icon) icon.textContent = abierta ? 'close' : 'menu';
}
function openSidebar() { document.getElementById('sidebar')?.classList.add('open'); updateOverlay(); }
function closeSidebar() { document.getElementById('sidebar')?.classList.remove('open'); updateOverlay(); }
function toggleSidebar() { isSidebarOpen() ? closeSidebar() : openSidebar(); }
function renderEscapaditasPanel() {
  const box = document.getElementById('sidebarEscapaditasEvents');
  if (!box) return;
  const q = (document.getElementById('escapaditasLocationInput')?.value || '').trim().toLowerCase();
  const destino = document.getElementById('escapadasDestination')?.value || 'Jalisco';
  const origen = document.getElementById('escapadasOrigin')?.value || '';
  const norm = (v) => String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let lista = escapadas.filter(t => t.active !== false && t.is_sponsored === true && t.is_template !== true);
  lista = lista.filter(t => {
    const dest = norm(t.destination_state || t.destination_city || t.venue_city || '');
    return destino === 'Jalisco' ? (dest.includes('jalisco') || ['guadalajara','zapopan','tlaquepaque','tlajomulco'].some(c=>dest.includes(c))) : dest.includes(norm(destino));
  });
  if (q) lista = lista.filter(t => norm(`${t.name} ${t.venue_name||''} ${t.destination_city||''}`).includes(norm(q)));
  box.innerHTML = `<div style="padding:16px">
    <p style="color:var(--text-2);line-height:1.5">Tours patrocinados para venir${origen ? ' desde <b>'+esc(origen)+'</b>' : ''} a <b>${esc(destino)}</b>. Solo se muestran escapadas que pagan publicidad y están capturadas en <code>escapadas.json</code>.</p>
    <div id="escapaditasList" style="display:flex;flex-direction:column;gap:10px"></div></div>`;
  const list = box.querySelector('#escapaditasList');
  if (!lista.length) {
    list.innerHTML = `<div class="escapadas-empty"><span class="ms">luggage</span><b>Por el momento no tenemos escapadas disponibles</b><p>Cuando un tour patrocinado a ${esc(destino)} se capture en escapadas.json, aparecerá aquí.</p></div>`;
    return;
  }
  for (const item of lista) {
    const card = tarjeta({...item, category:item.category||'events', summary:item.summary||item.description||''});
    card.insertAdjacentHTML('beforeend', `<div class="escapada-price">${item.price ? esc(item.price) : 'Precio sin publicar'} · Patrocinado</div>`);
    list.appendChild(card);
  }
}
function openEscapaditas() {
  document.getElementById('sidebarRight')?.classList.add('open');
  document.body.classList.remove('escapaditas-closed');
  renderEscapaditasPanel(); updateOverlay();
  // Escapadas nuevas: destino elegido + solo tours patrocinados de escapadas.json.
}
function closeEscapaditas() {
  document.getElementById('sidebarRight')?.classList.remove('open');
  document.body.classList.add('escapaditas-closed'); updateOverlay();
}
function toggleEscapaditas() {
  if (isDesktop()) {
    document.body.classList.toggle('escapaditas-closed');
    const panel = document.getElementById('sidebarRight');
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) renderEscapaditasPanel();
  } else { isEscapaditasOpen() ? closeEscapaditas() : openEscapaditas(); }
  updateOverlay();
}
function updateEscapaditasLocation() {
  if (!navigator.geolocation) return toast('Tu dispositivo no tiene geolocalización');
  navigator.geolocation.getCurrentPosition((p) => {
    if (map) map.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 10 });
    const label = document.getElementById('escapaditasDateLabel');
    if (label) label.textContent = 'Escapadas desde tu ubicación · 3 h / 250 km';
    renderEscapaditasPanel(); toast('Ubicación actualizada para Escapaditas');
  }, () => toast('No se pudo obtener tu ubicación'));
}
function toggleHelpPanel() {
  const panel = document.getElementById('helpPanel');
  if (!panel) return;
  panel.classList.toggle('open');
  if (panel.classList.contains('open')) { closeSubmenu(); }
}
function handleOverlayClick() { closeSidebar(); closeEscapaditas(); closeSubmenu(); document.getElementById('helpPanel')?.classList.remove('open'); }

/* ---------- Categorías: píldoras v2 + botón/submenú original ---------- */
function setCategory(key) {
  filtroCat = key; showingOnlyFavorites = false;
  document.getElementById('favViewBtn')?.classList.remove('active');
  renderCategorias(); renderMainCategories(); renderLista(); closeSubmenu();
}
function renderCategorias() {
  const box = document.getElementById("cat-groups");
  if (!box) return;
  box.innerHTML = "";
  for (const g of GROUPS) {
    for (const [key, c] of Object.entries(CATEGORIES).filter(([, c]) => c.group === g)) {
      const b = document.createElement("button");
      b.className = "cat-pill" + (filtroCat === key ? " active" : "");
      b.style.background = filtroCat === key ? c.color : "";
      b.innerHTML = `<span class="ms" style="color:${filtroCat === key ? "#fff" : c.color}">${c.icon}</span>${c.label}`;
      b.addEventListener("click", () => setCategory(key));
      box.appendChild(b);
    }
  }
}
function renderMainCategories() {
  const container = document.getElementById('mainCategories');
  if (!container) return;
  const c = catOf(filtroCat);
  container.innerHTML = `
    <button class="cat-btn" data-type="category" onclick="event.stopPropagation(); openSubmenu('category')" data-label="Categorías" aria-label="Categorías" title="Categorías">
      <span class="ms fill" id="categoryIcon" style="color:${c.color}">${c.icon}</span>
    </button>
    <button class="cat-btn" onclick="toggleEscapaditas()" aria-label="Escapaditas" title="Escapaditas" style="background:var(--tertiary);color:#fff;border-color:var(--tertiary)">
      <span class="ms fill">luggage</span>
    </button>`;
}
function openSubmenu(type) {
  const submenu = document.getElementById('submenu');
  document.getElementById('submenuSearchBox').style.display = type === 'category' ? 'flex' : 'none';
  if (type === 'category') document.getElementById('submenuSearchInput').value = '';
  renderSubmenuOptions('');
  submenu.classList.add('open');
  document.getElementById('helpPanel')?.classList.remove('open');
}
function closeSubmenu() { document.getElementById('submenu')?.classList.remove('open'); }
function renderSubmenuOptions(searchTerm) {
  const box = document.getElementById('submenuOptions');
  const q = (searchTerm || '').toLowerCase();
  box.innerHTML = '';
  for (const g of GROUPS) {
    const items = Object.entries(CATEGORIES).filter(([, c]) => c.group === g && c.label.toLowerCase().includes(q));
    if (!items.length) continue;
    box.insertAdjacentHTML('beforeend', `<div class="submenu-group" style="font-size:11px;font-weight:800;color:var(--text-3);text-transform:uppercase;padding:10px 8px 4px">${g}</div>`);
    for (const [key, c] of items) {
      const b = document.createElement('button');
      b.className = 'submenu-option' + (filtroCat === key ? ' active' : '');
      b.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;padding:10px;border:none;background:transparent;border-radius:12px;cursor:pointer;color:var(--text);font-weight:700;text-align:left';
      b.innerHTML = `<span class="ms" style="color:${c.color};background:${c.bg};border-radius:999px;padding:6px">${c.icon}</span>${c.label}`;
      b.addEventListener('click', () => setCategory(key));
      box.appendChild(b);
    }
  }
}
function filterSubmenuOptions() { renderSubmenuOptions(document.getElementById('submenuSearchInput').value); }

/* ---------- Idioma, ciudad, publicidad, búsqueda, GPS (original) ---------- */
const LANGUAGES = [
  { id:'auto', label:'AUTO · Automático' }, { id:'es', label:'ES · Español' },
  { id:'en', label:'EN · English' }, { id:'fr', label:'FR · Français' },
  { id:'pt', label:'PT · Português' }, { id:'de', label:'DE · Deutsch' }
];
function toggleLanguageModal() {
  const list = document.getElementById('languageList');
  list.innerHTML = LANGUAGES.map(l => `
    <div class="ads-plan" style="cursor:pointer" onclick="selectLanguage('${l.id}')">
      <div class="ads-plan-icon"><span class="ms fill">language</span></div>
      <div class="ads-plan-info"><h4>${l.label}</h4><p>${l.id === 'auto' ? 'Idioma de tu navegador' : 'Interfaz en este idioma'}</p></div>
    </div>`).join('');
  document.getElementById('languageModal')?.classList.add('open');
}
function closeLanguageModal() { document.getElementById('languageModal')?.classList.remove('open'); }
function selectLanguage(id) {
  const nav = (navigator.language || 'es').slice(0, 2);
  currentLang = id === 'auto' ? (['es','en','fr','pt','de'].includes(nav) ? nav : 'es') : id;
  document.getElementById('langBadgeLabel').textContent =
    (id === 'auto' ? 'AUTO · ' : '') + currentLang.toUpperCase();
  document.documentElement.lang = currentLang === 'es' ? 'es-MX' : currentLang;
  setFestiveLang(currentLang);
  applyFestiveTheme(detectFestiveTheme());
  closeLanguageModal();
  toast(currentLang === 'es' ? 'Idioma actualizado' : 'Language updated');
}
function openCitySelector() {
  const list = document.getElementById('cityList');
  list.innerHTML = CITIES.map(city => `
    <div class="ads-plan" style="opacity:${city.active ? 1 : .5};cursor:${city.active ? 'pointer' : 'default'}"
      ${city.active ? `onclick="selectCity('${city.id}')"` : ''}>
      <div class="ads-plan-icon"><span class="ms fill">location_city</span></div>
      <div class="ads-plan-info"><h4>${city.name}</h4><p>${city.active ? 'Disponible' : 'Próximamente'}</p></div>
    </div>`).join('');
  document.getElementById('cityModal')?.classList.add('open');
}
function closeCityModal() { document.getElementById('cityModal')?.classList.remove('open'); }
function selectCity(id) {
  const city = CITIES.find(c => c.id === id);
  if (!city || !city.active) return;
  currentCity = city;
  document.getElementById('cityLabel').textContent = city.name;
  if (map) map.flyTo({ center: [city.center.lng, city.center.lat], zoom: 12 });
  closeCityModal();
}
function openAdsModal() { document.getElementById('adsModal')?.classList.add('open'); }
function closeAdsModal() { document.getElementById('adsModal')?.classList.remove('open'); }
function onSearchInput() {
  textoBusca = document.getElementById('searchInput')?.value || '';
  renderLista();
}
function searchNearMe() {
  if (!navigator.geolocation) return toast('Tu dispositivo no tiene geolocalización');
  navigator.geolocation.getCurrentPosition((p) => {
    if (map) map.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 });
    toast('Te ubicamos en el mapa');
  }, () => toast('No se pudo obtener tu ubicación'));
}

/* ---------- Tema, modal genérico v2, publicidad v2, cuenta ---------- */
function toggleTheme() {
  temaOscuro = !temaOscuro;
  document.documentElement.dataset.theme = temaOscuro ? "dark" : "light";
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = temaOscuro ? 'light_mode' : 'dark_mode';
  if (map && baseStyle) {
    map.setStyle(temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle));
    map.once("styledata", () => renderLista());
  }
}
function mostrarModal(html) {
  const back = document.getElementById("modal-backdrop");
  back.querySelector(".modal").innerHTML = `<button class="icon-btn modal-close" id="modal-close" aria-label="Cerrar"><span class="ms">close</span></button>` + html;
  back.classList.add("open");
  document.getElementById("modal-close").addEventListener("click", cerrarModal);
}
function cerrarModal() { document.getElementById("modal-backdrop")?.classList.remove("open"); }
function abrirModalPublicidad(ad) {
  mostrarModal(`<div class="modal-body">
    <span class="badge sponsored">Publicidad</span>
    <h2>${esc(ad.name)}</h2><p>${esc(ad.summary || "")}</p>
    <p><b>Contacto:</b> ${esc(ad.contact || "contacto@2dtoday.com.mx")}</p>
    <div class="modal-actions">
      <button class="btn gold" id="btn-anunciate"><span class="ms">campaign</span>Quiero anunciarme</button>
      <button class="btn" id="btn-cerrar-modal">Cerrar</button>
    </div></div>`);
  document.getElementById("btn-anunciate").addEventListener("click", openAdsModal);
  document.getElementById("btn-cerrar-modal").addEventListener("click", cerrarModal);
}

/* ---------- PWA instalar (original) ---------- */
function installPWA() {
  if (deferredInstallPrompt) { deferredInstallPrompt.prompt(); deferredInstallPrompt = null; }
  else toast('Instala desde el menú del navegador: Instalar app / Añadir a pantalla de inicio');
  dismissInstallBanner();
}
function dismissInstallBanner() { document.getElementById('installBanner')?.classList.remove('show'); }

/* ---------- Mapa v2 MapLibre (sin quitar) ---------- */
async function iniciarMapa() {
  baseStyle = await fetchLibertyStyle();
  map = new maplibregl.Map({
    container: "map",
    style: temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle),
    center: [-103.3475, 20.6767], zoom: 12, minZoom: 7,
    maxBounds: [[-105.7, 18.9], [-101.5, 22.8]],
    attributionControl: true,
  });
  map.addControl(new maplibregl.NavigationControl(), "bottom-right");
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "bottom-right");
  map.on("load", () => renderLista());
  setInterval(() => { if (map) pintarCarreras(map, carreras); }, 60000);
}
function greetingByHour() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

async function init() {
  loadFavorites();
  setFestiveLang(currentLang);
  applyFestiveTheme(detectFestiveTheme());
  const greet = document.getElementById('splashGreeting');
  // El tema festivo manda en el saludo; si es default, saludo por hora original.
  if (greet && document.documentElement.dataset.festive === 'default') greet.textContent = greetingByHour();
  await cargarDatos();
  renderCategorias(); renderMainCategories(); renderCalendar(); syncChips();
  if (isDesktop()) openSidebar();
  document.querySelectorAll("[data-fecha]").forEach((b) => b.addEventListener("click", () => setDateFilter(b.dataset.fecha)));
  document.getElementById('escapaditasLocationInput')?.addEventListener('input', renderEscapaditasPanel);
  document.getElementById('escapadasDestination')?.addEventListener('change', renderEscapaditasPanel);
  document.getElementById('escapadasOrigin')?.addEventListener('change', renderEscapaditasPanel);
  const viewMenu = document.getElementById('viewMenu');
  const cerrarViewMenu = () => { viewMenu?.classList.remove('open'); document.getElementById('btn-view-menu')?.setAttribute('aria-expanded','false'); };
  document.getElementById('btn-view-menu')?.addEventListener('click', (e) => {
    e.stopPropagation(); const abierto = viewMenu.classList.toggle('open');
    document.getElementById('btn-view-menu').setAttribute('aria-expanded', String(abierto));
  });
  const elegirVista = (jalisco) => {
    map?.flyTo(jalisco ? { center: [-103.5, 20.9], zoom: 7.5 } : { center: [-103.3475, 20.6767], zoom: 12 });
    document.getElementById('btn-jalisco').classList.toggle('active', jalisco);
    document.getElementById('btn-gdl').classList.toggle('active', !jalisco);
    document.getElementById('viewMenuLabel').textContent = jalisco ? 'Ver Jalisco' : 'Ver Guadalajara';
    cerrarViewMenu();
  };
  document.getElementById("btn-jalisco")?.addEventListener("click", () => elegirVista(true));
  document.getElementById("btn-gdl")?.addEventListener("click", () => elegirVista(false));
  document.addEventListener('click', (e) => { if (viewMenu?.classList.contains('open') && !viewMenu.contains(e.target)) cerrarViewMenu(); });
  document.getElementById("btn-avisos")?.addEventListener("click", async () => {
    const estado = await estadoPush();
    if (estado === "activo") { await desactivarAvisos(); toast("Avisos desactivados"); }
    else { const r = await activarAvisos(); toast(r.ok ? "Avisos activados" : (r.error || "No se pudo activar")); }
  });
  document.getElementById("btn-prueba-push")?.addEventListener("click", async () => {
    toast((await enviarPrueba().catch(() => false)) ? "Prueba enviada, revisa tus notificaciones" : "Push no disponible aquí (Laragon/local sin VAPID). En Vercel revisa el README.");
  });
  document.getElementById("btn-cuenta")?.addEventListener("click", () => mostrarModal(`<div class="modal-body">
    <h2>Mi cuenta</h2>
    <p>El registro y login llegan en una fase futura (ver README). Por ahora tus favoritos se guardan en este dispositivo (${favorites.length} favorito${favorites.length === 1 ? '' : 's'}).</p>
    <div class="modal-actions"><button class="btn primary" onclick="document.getElementById('modal-backdrop').classList.remove('open')">Entendido</button></div></div>`));
  document.getElementById("modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") cerrarModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    cerrarModal(); closeEventDetail(); closeRoutePicker(); closeAdsModal(); closeCityModal();
    closeLanguageModal(); if (calendarOpen) cancelDateFilterPanel(); closeSubmenu();
    document.getElementById('helpPanel')?.classList.remove('open');
  });
  document.addEventListener('click', (e) => {
    // Calendario: NO se cierra al hacer clic fuera; solo Done o ESC.
    if (!isDesktop() && isSidebarOpen() && !e.target.closest('#sidebar') && !e.target.closest('#menuBtn') && !e.target.closest('.header') && !e.target.closest('#dateFilterPanel')) closeSidebar();
    const help = document.getElementById('helpPanel');
    if (help?.classList.contains('open') && !help.contains(e.target) && !e.target.closest('#helpFab')) help.classList.remove('open');
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredInstallPrompt = e;
    document.getElementById('installBanner')?.classList.add('show');
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'OPEN_EVENT' && e.data.eventId) openEventDetailById(e.data.eventId);
    });
  }
  const params = new URLSearchParams(location.search);
  const openId = params.get("openEvent") || params.get("openPlace");
  temaOscuro = false; document.documentElement.dataset.theme = "light";
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = 'dark_mode';
  if (!isDesktop()) closeSidebar(); else openSidebar();
  await iniciarMapa();
  map?.on('click', () => { if (!isDesktop() && isSidebarOpen()) closeSidebar(); });
  renderLista();
  if (openId) setTimeout(() => openEventDetailById(openId), 800);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  setTimeout(() => {
    const s = document.getElementById("splash");
    s?.classList.add("hide"); setTimeout(() => { if (s) s.style.display = 'none'; }, 600);
  }, 1100);
}

/* Funciones globales que usa el HTML original (onclick) */
Object.assign(window, {
  toggleEscapaditas, toggleHelpPanel, toggleDateFilterPanel, toggleFavoritesView,
  toggleSidebar, toggleTheme, openCitySelector, toggleLanguageModal, searchNearMe,
  openAdsModal, changeCalendarMonth, setDateFilter, closeDateFilterPanel,
  closeSidebar, closeEscapaditas, closeAdsModal, closeCityModal, closeLanguageModal,
  selectCity, selectLanguage, closeSubmenu, openSubmenu, filterSubmenuOptions,
  onSearchInput, onCalendarDayClick, clearDateFilter, closeEventDetail,
  openEventDetailById, openRoute, closeRoutePicker, executeRoute, shareEvent,
  toggleFavoriteById, handleOverlayClick, installPWA, dismissInstallBanner,
  updateEscapaditasLocation, showToast, cancelDateFilterPanel, renderEscapaditasPanel
});

init();
