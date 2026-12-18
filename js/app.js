/* app.js — 2DTODAY v2.0 FINAL FUSIONADA
   Fusión sin quitar nada:
   - v2 que le gustó a Alan: MapLibre + OpenFreeMap estilo propio 2DTODAY,
     iconos Material Symbols por categoría, paleta exacta, pines dinámicos,
     carreras.json calle por calle, publicidad, SEO/PWA,
     push con el Worker de Cloudflare de Alan (cloudflare/), rutas relativas (Laragon).
   - Original 2dtoday.com.mx restaurado exacto: sidebar-top centrada,
     botones del header, categorías, toggleEscapaditas(), toggleHelpPanel(),
     toggleDateFilterPanel(event) con calendario de rango, días festivos
     dinámicos (js/festivos.js), modales como la imagen (hero, corazón
     blanco, X negra, Cómo llegar/Compartir, AUDIENCIA, ACCESIBILIDAD,
     Más Detalles verde), iconos de audiencia (js/audiencia.js) y
     favoritos (localStorage 2dtoday_favorites_v1, pines rojos #E11D48).
   Favoritos con push de Cloudflare: al dar corazón, js/push-client.js
   pide permiso, se suscribe con la VAPID pública del Worker
   cintia.weapon276.workers.dev y programa el aviso del evento; al
   quitar el favorito avisa al Worker. Si el Worker no responde, el
   favorito se guarda igual en localStorage. Sin claves privadas aquí. */
import { CATEGORIES, GROUPS, catOf } from "./categorias.js";
import { fetchLibertyStyle, to2dtodayStyle, to2dtodayDarkStyle } from "./map-style.js";
import { estadoCarrera, esCarreraDemo, coordenadasRutaValidas, tieneRuta, distanciaTotalCarrera, pintarCarreras, ocultarCarreras, resaltarTramo, crearPinSalidaMeta } from "./carreras.js";
import { activarAvisos, quitarAvisos, CLOUDFLARE_PUSH_URL } from "./push-client.js"; // push + actividad/calificaciones: misma base del Worker
import { esBazarDemo, pintarBazares, ocultarBazares } from "./bazares.js";
import { detectFestiveTheme, applyFestiveTheme, setFestiveLang } from "./festivos.js";
import { AGE_CATEGORIES, ACCESSIBILITY_CATEGORIES, detectEventAudiences, detectEventAccessibility, buildIconRow } from "./audiencia.js";
import { construirIndice } from "./detalle.js"; // v20: índice único de fichas, sin carpetas por evento

const ESCAPADITAS_ENABLED = false; // ← Cambia a true para activar Escapaditas (como el original)
const FAVORITES_KEY = '2dtoday_favorites_v1';
const NOTIF_LOG_KEY = '2dtoday_notif_log_v1';
const NOTIF_SETTINGS_KEY = '2dtoday_notif_settings_v1';
/* Inicio de ciudades (ciudades.json) */
/* Contrato: {ciudades:[{id,nombre,estado,pais,paisCodigo,enabled,
   centro:[lng,lat],zoom}]}. Solo enabled se muestran y filtran; agregar
   una ciudad = editar ciudades.json. Sin archivo, fallback Guadalajara.
   El filtro por ciudad solo se aplica cuando Alan elige una en el
   selector (al abrir se ve todo Jalisco, como siempre). */
const CIUDADES_FALLBACK = [
  { id: 'guadalajara', nombre: 'Guadalajara', estado: 'Jalisco', pais: 'México', paisCodigo: 'MX', enabled: true, centro: [-103.3440, 20.6736], zoom: 12 },
];
let ciudades = CIUDADES_FALLBACK.slice();
let currentCity = ciudades[0];
let ciudadFiltroActiva = false;
/* Fin de ciudades (ciudades.json) */
let currentLang = 'es';
const MONTH_NAMES_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const HOY = new Date();
const imgSegura = (u) => (u && /^https?:\/\//.test(u) && !/instagram|cdninstagram|fbcdn\.net/.test(u)) ? u : "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Inicio de numeroCoordenada */
/* "" o null NO es coordenada: +"" === 0 y el pin caía en 0,0 fuera del mapa. */
function numeroCoordenada(valor) {
  if (valor === null || valor === undefined || typeof valor === 'boolean') return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}
/* Fin de numeroCoordenada */
/* Inicio de coordenadasValidas */
/* Rango razonable de México (cubre Jalisco y futuros estados). */
function coordenadasValidas(latitud, longitud) {
  const lat = numeroCoordenada(latitud), lng = numeroCoordenada(longitud);
  if (lat === null || lng === null) return null;
  if (lat < 14 || lat > 33 || lng < -119 || lng > -86) return null;
  return { lat, lng };
}
/* Fin de coordenadasValidas */
/* Inicio de coordsDe */
function coordsDe(item) {
  if (!item) return null;
  return coordenadasValidas(item.latitude ?? item.lat, item.longitude ?? item.lng);
}
/* Fin de coordsDe */
const fmtFecha = (f) => f ? new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" }) : "";
const keyDe = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const esHoy = (f) => f === keyDe(new Date());
const toDateOnly = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dateToKey = keyDe;
const keyToDate = (k) => new Date(`${k}T12:00:00`);

let map, eventos = [], lugares = [], carreras = [], publicidad = [], escapadas = [], rutasComida = [];
let bazares = [], espaciosPublicitarios = [];
let cercaDeMi = null; // {lat,lng,radioKm:5} cuando "Buscar cerca de mí" está activo
let pinSeleccionado = null, firmaPines = '';
let temporizadorBusqueda = null, temporizadorFiltro = null, temporizadorRevisionDatos = null, revisandoDatos = false;
const textosDatos = new Map(); // archivo -> último texto, para detectar cambios sin parpadeo
let filtroFecha = "hoy", filtroCat = "all", textoBusca = "", markers = [], raceMarkers = [];
let temaOscuro = false; // Alan: siempre claro al abrir; oscuro solo con el botón de tema.
let baseStyle = null, currentOpenEvent = null, routeTarget = null;
let mapRouteTarget = null, pendingMapRouteMode = 'foot', mapRouteMarkers = [], rutaEnMapaActual = null;
let favorites = [], showingOnlyFavorites = false;
let rangeStart = null, rangeEnd = null, calViewDate = new Date();
let pendingFiltroFecha = null, pendingRangeStart = null, pendingRangeEnd = null, calendarOpen = false;
let deferredInstallPrompt = null;

/* Inicio de fuentes de datos JSON */
/* Todos los JSON de la app. Se leen con cache:"no-store" para que la
   auto-actualización vea el archivo nuevo sin cerrar/reabrir la PWA.
   Si un archivo aún no existe (bazares/ciudades/espacios los crea otro
   frente), se usa su fallback y la app sigue igual. */
const FUENTES_DATOS = [
  { archivo: 'eventos.json', fallback: [], asignar: (d) => { eventos = Array.isArray(d) ? d : []; } },
  { archivo: 'lugares.json', fallback: [], asignar: (d) => { lugares = Array.isArray(d) ? d : []; } },
  { archivo: 'carreras.json', fallback: [], asignar: (d) => { carreras = Array.isArray(d) ? d : []; } },
  { archivo: 'bazares.json', fallback: [], asignar: (d) => { bazares = Array.isArray(d) ? d : []; } },
  { archivo: 'publicidad.json', fallback: [], asignar: (d) => { publicidad = Array.isArray(d) ? d : []; } },
  { archivo: 'escapadas.json', fallback: [], asignar: (d) => { escapadas = Array.isArray(d) ? d : []; } },
  { archivo: 'rutas-de-comida.json', fallback: [], asignar: (d) => { rutasComida = Array.isArray(d) ? d : []; } },
  { archivo: 'ciudades.json', fallback: null, asignar: (d) => aplicarCiudades(d) },
  { archivo: 'espacios-publicitarios.json', fallback: null, asignar: (d) => aplicarEspaciosPublicitarios(d) },
];
/* Fin de fuentes de datos JSON */
/* Inicio de aplicarCiudades */
function aplicarCiudades(datos) {
  const lista = Array.isArray(datos?.ciudades) ? datos.ciudades.filter(c => c && c.enabled) : [];
  if (!lista.length) return;
  const idPrevio = currentCity?.id;
  ciudades = lista;
  currentCity = ciudades.find(c => c.id === idPrevio) || ciudades[0];
  if (!ciudades.some(c => c.id === idPrevio)) ciudadFiltroActiva = false;
  const label = document.getElementById('cityLabel');
  if (label && currentCity) label.textContent = currentCity.nombre;
}
/* Fin de aplicarCiudades */
/* Inicio de aplicarEspaciosPublicitarios */
function aplicarEspaciosPublicitarios(datos) {
  espaciosPublicitarios = Array.isArray(datos?.slots) ? datos.slots : [];
  renderSlotMapa();
}
/* Fin de aplicarEspaciosPublicitarios */
/* Inicio de leerFuenteDatos */
async function leerFuenteDatos(fuente) {
  try {
    const r = await fetch(new URL(fuente.archivo, APP_ROOT), { cache: 'no-store' });
    if (!r.ok) return null;
    const texto = await r.text();
    return { texto, datos: JSON.parse(texto) };
  } catch (e) { return null; }
}
/* Fin de leerFuenteDatos */
/* Inicio de cargarDatos */
async function cargarDatos() {
  await Promise.all(FUENTES_DATOS.map(async (fuente) => {
    const leido = await leerFuenteDatos(fuente);
    if (leido) { textosDatos.set(fuente.archivo, leido.texto); fuente.asignar(leido.datos); }
    else if (fuente.fallback !== null) fuente.asignar(fuente.fallback);
  }));
  construirUrlIds();
}
/* Fin de cargarDatos */
/* Inicio de revisarDatosActualizados */
// Cada 60 s y al volver a la pestaña/app: si algún JSON cambió, se
// repinta lista/mapa conservando filtros y posición (no se mueve la
// cámara ni se recrean pines si nada cambió).
async function revisarDatosActualizados() {
  if (revisandoDatos || document.hidden) return;
  revisandoDatos = true;
  try {
    let cambio = false;
    await Promise.all(FUENTES_DATOS.map(async (fuente) => {
      const leido = await leerFuenteDatos(fuente);
      if (!leido) return;
      if (textosDatos.get(fuente.archivo) === leido.texto) return;
      textosDatos.set(fuente.archivo, leido.texto);
      fuente.asignar(leido.datos);
      cambio = true;
    }));
    if (cambio) {
      construirUrlIds();
      firmaPines = '';
      renderLista();
      renderEscapaditasPanel();
    }
  } finally { revisandoDatos = false; }
}
/* Fin de revisarDatosActualizados */
/* Inicio de instalarAutoActualizacion */
function instalarAutoActualizacion() {
  setInterval(revisarDatosActualizados, 60000);
  const alVolver = () => {
    clearTimeout(temporizadorRevisionDatos);
    temporizadorRevisionDatos = setTimeout(revisarDatosActualizados, 800);
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) alVolver(); });
  window.addEventListener('focus', alVolver);
}
/* Fin de instalarAutoActualizacion */

/* ---------- Ficha por ID sin carpetas (v20, escalable) ----------
   Un solo índice (js/detalle.js) asigna el urlId de cada evento, lugar,
   carrera, bazar, publicidad, escapada y ruta. En producción la ficha
   es www.2dtoday.com.mx/<id>/ (api/evento.js la renderiza en servidor);
   en Laragon/GitHub Pages, sin servidor, Más Detalles/Compartir enlaza
   a la única plantilla evento/?id=<id> dentro de la subruta real.
   Cero carpetas por evento: 20 mil eventos = solo JSON. */
let paginaPorObjeto = new Map();
let indiceFichas = new Map();
/* Raíz real de la app: js/app.js vive en <raíz>/js/, así que ../ desde
   este módulo es la raíz con o sin barra final, en Laragon /2d2.0/,
   GitHub Pages /cintia/ y Vercel /. */
const APP_ROOT = new URL('../', import.meta.url);
/* Inicio de construirUrlIds */
function construirUrlIds() {
  const { indice, porObjeto } = construirIndice({
    eventos, lugares, carreras, bazares, publicidad, escapadas, rutasComida,
  });
  indiceFichas = indice;
  paginaPorObjeto = porObjeto;
}
/* Fin de construirUrlIds */
/* Inicio de paginaDe */
function paginaDe(item) {
  if (!item) return null;
  if (paginaPorObjeto.has(item)) return paginaPorObjeto.get(item);
  const mismo = (x) => String(x.id) === String(item.id) &&
    (!item.name || x.name === item.name || x.title === item.name);
  let real = null;
  if (item._rutaId) real = rutasComida.find(x => String(x.id) === String(item._rutaId));
  if (!real && (item._esBazar || item.category === 'bazar')) real = bazares.find(mismo);
  if (!real && (item._esCarrera || item.route || item.streets)) real = carreras.find(mismo);
  if (!real && item._esRutaComida) real = rutasComida.find(mismo);
  // Copia sin identidad (favoritos, spread): desempatar ids duplicados
  // con fecha+hora+sede, no solo id+nombre.
  if (!real) real = eventos.find(e => String(e.id) === String(item.id) &&
    e.start_date === item.start_date && e.name === (item.name || item.title) &&
    (item.start_time === undefined || (e.start_time || '') === (item.start_time || '')) &&
    (item.venue_name === undefined || (e.venue_name || '') === (item.venue_name || '')));
  if (!real) real = eventos.find(e => String(e.id) === String(item.id) && e.start_date === item.start_date && e.name === (item.name || item.title));
  if (!real) real = lugares.find(mismo) || bazares.find(mismo) || carreras.find(mismo) || publicidad.find(mismo) ||
    escapadas.find(mismo) || rutasComida.find(mismo) || eventos.find(mismo);
  return real ? (paginaPorObjeto.get(real) || null) : null;
}
/* Fin de paginaDe */
/* Inicio de urlIdDe */
function urlIdDe(item) {
  return paginaDe(item)?.urlId || null;
}
/* Fin de urlIdDe */
/* Inicio de eventoPageUrl */
/* Producción (www/2dtoday.com.mx): /<id>/ limpio, renderizado por
   api/evento.js. Cualquier otro host/subruta (Laragon, GitHub Pages):
   evento/?id=<id> desde APP_ROOT, que sí existe sin servidor. */
function eventoPageUrl(item) {
  const pagina = paginaDe(item);
  if (!pagina) return null;
  if (location.hostname === 'www.2dtoday.com.mx' || location.hostname === '2dtoday.com.mx') {
    return `https://www.2dtoday.com.mx/${pagina.urlId}/`;
  }
  return new URL(`evento/?id=${encodeURIComponent(pagina.urlId)}`, APP_ROOT).href;
}
/* Fin de eventoPageUrl */
/* Inicio de eventoCanonicalUrl */
function eventoCanonicalUrl(item) {
  const pagina = paginaDe(item);
  return pagina ? `https://www.2dtoday.com.mx/${pagina.urlId}/` : null;
}
/* Fin de eventoCanonicalUrl */
/* Inicio de paginaEtiqueta */
function paginaEtiqueta(item) { return paginaDe(item)?.etiqueta || 'Página del evento'; }
/* Fin de paginaEtiqueta */

/* ---------- Cierre central de paneles/modales ----------
   Abrir cualquier modal/panel cierra el submenú de categorías y los demás.
   Excepciones: el calendario SOLO se cierra con Done/ESC (no se cancela al
   abrir otra cosa, pero abrir el calendario sí cierra el submenú), y la
   sidebar principal no se cierra al abrir modales (es el panel base). */
/* Inicio de closeAllPanels */
function closeAllPanels(excepto = '') {
  if (excepto !== 'submenu') closeSubmenu();
  if (excepto !== 'help') document.getElementById('helpPanel')?.classList.remove('open');
  if (excepto !== 'view') {
    document.getElementById('viewMenu')?.classList.remove('open');
    document.getElementById('btn-view-menu')?.setAttribute('aria-expanded', 'false');
  }
  if (excepto !== 'event' && excepto !== 'route' && excepto !== 'maproute') closeEventDetail(); // rutas se abren sobre el detalle
  if (excepto !== 'route') closeRoutePicker();
  if (excepto !== 'maproute') closeMapRoutePicker();
  if (excepto !== 'ads') closeAdsModal();
  if (excepto !== 'city') closeCityModal();
  if (excepto !== 'language') closeLanguageModal();
  if (excepto !== 'actividad') { document.getElementById('actividadPanel')?.classList.remove('open');
    document.getElementById('actividadBtn')?.setAttribute('aria-expanded', 'false'); }
  if (excepto !== 'modal') cerrarModal();
  if (excepto !== 'escapaditas') closeEscapaditas();
}
/* Fin de closeAllPanels */

/* ---------- Cierre tocando el mapa / cualquier parte fuera ----------
   TODOS los modales/paneles se cierran tocando fuera de su tarjeta, no
   solo con la X. Única excepción: el calendario, que solo se cierra con
   Done (ESC cancela), como pidió Alan.
   Redundante a propósito (en el navegador real no cerraba):
   1) overlay a pantalla completa de cada modal (onclick en el HTML),
   2) listener global en captura que cierra cualquier panel abierto si el
      clic cae fuera de su tarjeta y fuera del botón que lo abre,
   3) map.on('click') en iniciarMapa()/init().
   No se cierra al clic DENTRO de la tarjeta (favorito, compartir,
   Cómo llegar, Más Detalles...) ni con el clic que lo abre: los botones
   que alternan (categorías, ayuda, escapaditas, vista) están exentos
   para que su propio toggle no lo reabra al instante. */
const PANELES_CIERRE_FUERA = [
  { nombre:'maproute',    id:'mapRouteModal',     tarjeta:'.map-route-card',     abre:'[data-detail-map-route],[data-ad-map-route]', cierra:() => closeMapRoutePicker() },
  { nombre:'route',       id:'routePickerModal',  tarjeta:'.route-picker-card',  abre:'[data-route],[data-detail-route],[data-ad-route]', cierra:() => closeRoutePicker() },
  { nombre:'event',       id:'eventDetailModal',  tarjeta:'.event-detail-card',  abre:'.pin,.event-card,.food-stop-pin', cierra:() => closeEventDetail() },
  { nombre:'ads',         id:'adsModal',          tarjeta:'.ads-modal-card',     abre:'.ads-button,#btn-anunciate,#anunciateMapaBtn,.mapa-banner-placeholder',      cierra:() => closeAdsModal() },
  { nombre:'city',        id:'cityModal',         tarjeta:'.ads-modal-card',     abre:'#cityBtn,.city-selector',         cierra:() => closeCityModal() },
  { nombre:'language',    id:'languageModal',     tarjeta:'.ads-modal-card',     abre:'.lang-badge',                     cierra:() => closeLanguageModal() },
  { nombre:'modal',       id:'modal-backdrop',    tarjeta:'.modal',              abre:'[data-sponsored-ad],.pin.sponsored-ad', cierra:() => cerrarModal() },
  { nombre:'help',        id:'helpPanel',         tarjeta:null,                  abre:'#helpFab,.help-fab',              cierra:() => document.getElementById('helpPanel')?.classList.remove('open') },
  { nombre:'submenu',     id:'submenu',           tarjeta:null,                  abre:'[data-type="category"],.main-categories', cierra:() => closeSubmenu() },
  { nombre:'escapaditas', id:'sidebarRight',      tarjeta:null,                  abre:'button[onclick*="toggleEscapaditas"]', cierra:() => closeEscapaditas() },
  { nombre:'actividad',   id:'actividadPanel',    tarjeta:null,                  abre:'#actividadBtn',                       cierra:() => { document.getElementById('actividadPanel')?.classList.remove('open'); document.getElementById('actividadBtn')?.setAttribute('aria-expanded','false'); } },
  { nombre:'view',        id:'viewMenu',          tarjeta:null,                  abre:'#viewMenu',                       cierra:() => { document.getElementById('viewMenu')?.classList.remove('open'); document.getElementById('btn-view-menu')?.setAttribute('aria-expanded','false'); } },
];
/* Inicio de hayPanelAbierto */
function hayPanelAbierto() {
  return PANELES_CIERRE_FUERA.some(p => document.getElementById(p.id)?.classList.contains('open'));
}
/* Fin de hayPanelAbierto */
/* Inicio de cerrarTodosLosModales */
function cerrarTodosLosModales() {
  // Clic en el mapa: cierra modales/paneles. El calendario NO (solo Done).
  for (const p of PANELES_CIERRE_FUERA) {
    if (document.getElementById(p.id)?.classList.contains('open')) p.cierra();
  }
}
/* Fin de cerrarTodosLosModales */
/* Inicio de cerrarAlTocarFuera */
function cerrarAlTocarFuera(e) {
  if (calendarOpen) return; // calendario: solo Done (ESC cancela)
  const destino = e.target instanceof Element ? e.target : null;
  if (!destino) return;
  /* Inicio de dentroDe */
  const dentroDe = (p) => {
    const el = document.getElementById(p.id);
    if (!el?.classList.contains('open')) return false;
    return p.tarjeta
      ? !!destino.closest(p.tarjeta) && el.contains(destino)
      : el.contains(destino);
  }
  /* Fin de dentroDe */;
  // Pila: el registro va de arriba (ruta) a abajo (vista). Si el clic cae
  // dentro de un panel abierto, solo se cierran los que están ENCIMA de
  // él (p. ej. clic en el detalle con la ruta abierta cierra la ruta y
  // deja el detalle; clic dentro de la ruta no cierra el detalle).
  const indiceTocada = PANELES_CIERRE_FUERA.findIndex(dentroDe);
  PANELES_CIERRE_FUERA.forEach((p, i) => {
    const el = document.getElementById(p.id);
    if (!el?.classList.contains('open')) return;
    if (indiceTocada >= 0 && i >= indiceTocada) return;
    if (p.abre && destino.closest(p.abre)) return;
    p.cierra();
  });
}
/* Fin de cerrarAlTocarFuera */
/* Inicio de instalarCierreModales */
function instalarCierreModales() {
  document.addEventListener('click', cerrarAlTocarFuera, true);
  // Overlays explícitos (además del onclick del HTML).
  const overlays = [
    ['.event-detail-overlay', () => closeEventDetail()],
    ['.route-picker-overlay', () => closeRoutePicker()],
    ['#adsModal .ads-modal-overlay', () => closeAdsModal()],
    ['#cityModal .ads-modal-overlay', () => closeCityModal()],
    ['#languageModal .ads-modal-overlay', () => closeLanguageModal()],
  ];
  for (const [sel, cierra] of overlays) {
    document.querySelector(sel)?.addEventListener('click', (e) => { e.stopPropagation(); cierra(); });
  }
}
/* Fin de instalarCierreModales */

/* ---------- Toast (original: toastContainer; v2: #toast) ---------- */
/* Inicio de showToast */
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
/* Fin de showToast */
const toast = (msg) => showToast(msg, 'info');

/* ---------- Favoritos (original exacto, push corregido sin Cloudflare) ---------- */
/* Inicio de loadFavorites */
function loadFavorites() {
  try { favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); if (!Array.isArray(favorites)) favorites = []; }
  catch (e) { favorites = []; }
}
/* Fin de loadFavorites */
/* Inicio de saveFavorites */
function saveFavorites() { try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch (e) {} }
/* Fin de saveFavorites */
/* Inicio de isFavorite */
function isFavorite(id) { return favorites.some(f => String(f.id) === String(id)); }
/* Fin de isFavorite */
/* Inicio de getEventStartDate */
function getEventStartDate(event) {
  const f = event.start_date || event.date; if (!f) return null;
  const d = new Date(`${f}T${event.start_time || event.time || '12:00'}:00-06:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
/* Fin de getEventStartDate */
/* Inicio de updateFavoriteUI */
function updateFavoriteUI(id, active) {
  document.querySelectorAll(`[data-fav-id="${CSS.escape(String(id))}"]`).forEach(el => {
    el.classList.toggle('active', active);
    const icon = el.querySelector('.ms');
    if (icon) icon.textContent = active ? 'favorite' : 'favorite_border';
  });
}
/* Fin de updateFavoriteUI */
/* Inicio de requestNotificationPermissionOnce */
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
/* Fin de requestNotificationPermissionOnce */
/* Inicio de scheduleNotificationsForFavorite */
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
/* Fin de scheduleNotificationsForFavorite */
/* Inicio de eventoParaPush */
/* Datos mínimos que viajan al Worker de Cloudflare al dar favorito. */
function eventoParaPush(event) {
  const inicio = getEventStartDate(event);
  return {
    id: String(event.id ?? event.slug ?? event.name ?? event.title),
    title: event.title || event.name || 'Evento',
    dateISO: inicio ? inicio.toISOString() : '',
    start_date: event.start_date || '', start_time: event.start_time || '',
    venue: event.venue_name || event.venue || '', venue_city: event.venue_city || '',
    url: eventoPageUrl(event) || new URL(`?openEvent=${encodeURIComponent(String(event.id ?? ''))}`, APP_ROOT).href,
  };
}
/* Fin de eventoParaPush */
/* Inicio de subscribeAndSchedulePush */
/* Corazón: permiso + suscripción + aviso programado en Cloudflare. */
async function subscribeAndSchedulePush(event) {
  const datos = eventoParaPush(event);
  if (!datos.dateISO) return { ok: true, sinFecha: true }; // lugar/ruta permanente: favorito sin aviso fechado
  const r = await activarAvisos(datos);
  if (!r.ok) toast('Favorito guardado ❤️. No pudimos activar el aviso en este dispositivo.');
  else toast('Favorito guardado ❤️. Te avisaremos antes del evento.');
  return r;
}
/* Fin de subscribeAndSchedulePush */
/* Inicio de unsubscribePushFavorite */
/* Al quitar el corazón, el Worker deja de avisar ese evento. */
async function unsubscribePushFavorite(id) {
  try { await quitarAvisos(String(id)); } catch (e) { /* el favorito local ya se quitó */ }
}
/* Fin de unsubscribePushFavorite */
/* Inicio de toggleFavorite */
function toggleFavorite(event) {
  const id = String(event.id ?? event.slug ?? event.name ?? event.title);
  const idx = favorites.findIndex(f => String(f.id) === id);
  if (idx >= 0) {
    favorites.splice(idx, 1); saveFavorites(); updateFavoriteUI(id, false);
    unsubscribePushFavorite(id);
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
    publicarActividad('va-a-asistir', event);
    showToast('Agregado a favoritos ❤️', 'favorite');
    scheduleNotificationsForFavorite(rec);
    subscribeAndSchedulePush(event).catch(() => toast('Favorito guardado ❤️. No pudimos activar el aviso en este dispositivo.'));
  }
}
/* Fin de toggleFavorite */
/* Inicio de buscarItem */
function buscarItem(id) {
  return eventos.find(e => String(e.id) === String(id)) || bazares.find(b => String(b.id) === String(id)) ||
    carreras.find(c => String(c.id) === String(id)) ||
    lugares.find(l => String(l.id) === String(id)) || publicidad.find(a => String(a.id) === String(id)) ||
    escapadas.find(a => String(a.id) === String(id)) || rutasComida.find(a => String(a.id) === String(id)) ||
    (favorites.find(f => String(f.id) === String(id)) || {}).eventData || null;
}
/* Fin de buscarItem */
/* Inicio de toggleFavoriteById */
function toggleFavoriteById(id) {
  const item = buscarItem(id);
  if (item) { toggleFavorite(item); return; }
  const idx = favorites.findIndex(f => String(f.id) === String(id));
  if (idx >= 0) { favorites.splice(idx, 1); saveFavorites(); updateFavoriteUI(id, false); if (showingOnlyFavorites) renderLista(); }
}
/* Fin de toggleFavoriteById */
/* Favoritos ya pasados: se OCULTAN de la vista de favoritos y de sus
   pines, pero NO se borran de localStorage (2dtoday_favorites_v1 queda
   intacto; si el evento se reprograma o se revisa el historial, el
   favorito sigue ahí). Sin fecha (lugares) nunca se considera pasado. */
/* Inicio de favoritoYaPaso */
function favoritoYaPaso(item) {
  const fecha = item?.start_date || item?.date ||
    (item?.dateISO ? String(item.dateISO).slice(0, 10) : '');
  return !!fecha && fecha < keyDe(new Date());
}
/* Fin de favoritoYaPaso */
/* Inicio de toggleFavoritesView */
function toggleFavoritesView() {
  closeAllPanels('favorites');
  showingOnlyFavorites = !showingOnlyFavorites;
  const btn = document.getElementById('favViewBtn');
  if (btn) btn.classList.toggle('active', showingOnlyFavorites);
  showToast(showingOnlyFavorites ? 'Mostrando solo favoritos' : 'Mostrando todos los eventos',
            showingOnlyFavorites ? 'favorite' : 'apps');
  renderLista();
}
/* Fin de toggleFavoritesView */

/* ---------- Filtros de fecha: chips v2 + panel/calendario original ---------- */
/* Inicio de pasaFecha */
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
/* Fin de pasaFecha */
/* Inicio de syncChips */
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
/* Fin de syncChips */
/* Inicio de normalizarFecha */
function normalizarFecha(v){ return v==='today'?'hoy':v==='tomorrow'?'manana':v==='this_weekend'?'finde':v; }
/* Fin de normalizarFecha */
/* Inicio de setDateFilter */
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
  syncChips(); renderCalendar(); renderListaConDebounce();
}
/* Fin de setDateFilter */
/* Inicio de clearDateFilter */
function clearDateFilter() {
  if (calendarOpen) { pendingFiltroFecha='all'; pendingRangeStart=null; pendingRangeEnd=null; syncChips(); renderCalendar(); return; }
  rangeStart = null; rangeEnd = null; setDateFilter('all');
}
/* Fin de clearDateFilter */
/* Inicio de toggleDateFilterPanel */
function toggleDateFilterPanel(event) {
  if (event) event.stopPropagation();
  const panel = document.getElementById('dateFilterPanel');
  if (!panel || calendarOpen) return; // abierto: solo Done (o ESC) lo cierra
  calendarOpen = true;
  pendingFiltroFecha = filtroFecha; pendingRangeStart = rangeStart; pendingRangeEnd = rangeEnd;
  panel.classList.add('open');
  calViewDate = pendingRangeStart ? new Date(pendingRangeStart) : new Date();
  renderCalendar(); syncChips(); closeAllPanels('calendar');
}
/* Fin de toggleDateFilterPanel */
/* Inicio de closeDateFilterPanel */
function closeDateFilterPanel() {
  // Botón Done: aplica lo elegido y recién entonces cierra.
  if (calendarOpen && pendingFiltroFecha) {
    filtroFecha = pendingFiltroFecha; rangeStart = pendingRangeStart; rangeEnd = pendingRangeEnd;
  }
  calendarOpen = false; pendingFiltroFecha = null;
  document.getElementById('dateFilterPanel')?.classList.remove('open');
  syncChips(); renderCalendar(); renderLista();
}
/* Fin de closeDateFilterPanel */
/* Inicio de cancelDateFilterPanel */
function cancelDateFilterPanel() { // ESC: cierra sin aplicar
  calendarOpen = false; pendingFiltroFecha = null; pendingRangeStart = rangeStart; pendingRangeEnd = rangeEnd;
  document.getElementById('dateFilterPanel')?.classList.remove('open');
  syncChips(); renderCalendar();
}
/* Fin de cancelDateFilterPanel */
/* Inicio de changeCalendarMonth */
function changeCalendarMonth(delta) {
  const destino = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + delta, 1);
  const hoy = new Date();
  // No se navega a meses ya pasados: solo hoy en adelante.
  if (destino < new Date(hoy.getFullYear(), hoy.getMonth(), 1)) return;
  calViewDate = destino;
  renderCalendar();
}
/* Fin de changeCalendarMonth */
/* Inicio de syncRangeDisplay */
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
/* Fin de syncRangeDisplay */
/* Inicio de renderCalendar */
function renderCalendar() {
  const label = document.getElementById('calendarMonthLabel');
  const daysEl = document.getElementById('calendarDays');
  if (!daysEl || !label) return;
  const ini = calendarOpen ? pendingRangeStart : rangeStart;
  const fin = calendarOpen ? pendingRangeEnd : rangeEnd;
  const year = calViewDate.getFullYear(), month = calViewDate.getMonth();
  label.textContent = `${MONTH_NAMES_ES[month]} ${year}`;
  const today = toDateOnly(new Date());
  const prevBtn = document.getElementById('calPrevBtn');
  if (prevBtn) {
    const esMesActual = year === today.getFullYear() && month === today.getMonth();
    prevBtn.disabled = esMesActual;
    prevBtn.setAttribute('aria-disabled', String(esMesActual));
  }
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let html = '';
  for (let i = 0; i < firstWeekday; i++) html += `<button class="cal-day other-month" disabled></button>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d), key = keyDe(date);
    let cls = 'cal-day';
    const esPasado = date < today; // solo hoy en adelante
    if (esPasado) cls += ' past';
    if (key === keyDe(today)) cls += ' today';
    if (ini && fin) {
      const a = toDateOnly(ini).getTime(), b = toDateOnly(fin).getTime(), t = date.getTime();
      if (t === a && t === b) cls += ' range-start range-end';
      else if (t === a) cls += ' range-start';
      else if (t === b) cls += ' range-end';
      else if (t > a && t < b) cls += ' in-range';
    } else if (ini && key === keyDe(ini)) cls += ' range-start range-end';
    html += esPasado
      ? `<button class="${cls}" type="button" disabled aria-disabled="true" aria-label="${d} (día pasado, no seleccionable)">${d}</button>`
      : `<button class="${cls}" type="button" onclick="onCalendarDayClick('${key}')">${d}</button>`;
  }
  daysEl.innerHTML = html;
  syncRangeDisplay();
}
/* Fin de renderCalendar */
/* Inicio de onCalendarDayClick */
function onCalendarDayClick(key) {
  if (key < keyDe(new Date())) return; // días pasados: nunca seleccionables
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
/* Fin de onCalendarDayClick */

/* ---------- Lista, tarjetas originales, pines v2 ---------- */
/* Inicio de normalizarTexto */
const normalizarTexto = (v) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
/* Fin de normalizarTexto */
/* Inicio de distanciaKmEntre */
// Haversine en km entre dos {lat,lng}. Pura: se verifica sin mapa.
function distanciaKmEntre(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371, rad = (g) => g * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/* Fin de distanciaKmEntre */
/* Inicio de distanciaCercaDeMi */
function distanciaCercaDeMi(item) {
  if (!cercaDeMi) return null;
  const c = coordsDe(item);
  return c ? distanciaKmEntre(cercaDeMi, c) : null;
}
/* Fin de distanciaCercaDeMi */
/* Inicio de pasaCercaDeMi */
function pasaCercaDeMi(item) {
  if (!cercaDeMi) return true;
  const d = distanciaCercaDeMi(item);
  return d !== null && d <= cercaDeMi.radioKm;
}
/* Fin de pasaCercaDeMi */
/* Inicio de formatearDistanciaKm */
function formatearDistanciaKm(km) {
  if (!Number.isFinite(km)) return '';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
/* Fin de formatearDistanciaKm */
/* Inicio de pasaCiudad */
// Filtro por ciudad elegida: venue_city (o ciudad/city) == nombre, o
// país del item == país de la ciudad cuando el item trae país.
function pasaCiudad(item) {
  if (!ciudadFiltroActiva || !currentCity) return true;
  const ciudadItem = normalizarTexto(item.venue_city || item.ciudad || item.city);
  if (ciudadItem && ciudadItem === normalizarTexto(currentCity.nombre)) return true;
  const paisItem = normalizarTexto(item.pais || item.country || item.paisCodigo);
  return !!paisItem && (paisItem === normalizarTexto(currentCity.pais) ||
    paisItem === normalizarTexto(currentCity.paisCodigo));
}
/* Fin de pasaCiudad */
/* Inicio de bazarPasaFecha */
// Demo siempre visible. Recurrente (dias): visible si el filtro es
// cualquier fecha o si hoy/mañana/finde cae en sus días. Con fecha
// única manda pasaFecha, como los eventos.
function bazarPasaFecha(bazar) {
  if (esBazarDemo(bazar)) return true;
  const dias = (bazar.dias || []).map(normalizarTexto);
  if (dias.length && filtroFecha !== 'range') {
    if (filtroFecha === 'all') return true;
    const nombres = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
    const hoy = toDateOnly(new Date());
    const diasFiltro = [];
    if (filtroFecha === 'hoy' || filtroFecha === 'today') diasFiltro.push(hoy);
    else if (filtroFecha === 'manana' || filtroFecha === 'tomorrow') { const m = new Date(hoy); m.setDate(m.getDate() + 1); diasFiltro.push(m); }
    else if (filtroFecha === 'finde' || filtroFecha === 'this_weekend') {
      const sab = new Date(hoy); sab.setDate(hoy.getDate() + ((6 - hoy.getDay() + 7) % 7));
      const dom = new Date(sab); dom.setDate(sab.getDate() + 1); diasFiltro.push(sab, dom);
    } else return true; // 7 días / este mes: un bazar semanal cae seguro
    return diasFiltro.some(d => dias.includes(nombres[d.getDay()]));
  }
  return !bazar.start_date || pasaFecha(bazar);
}
/* Fin de bazarPasaFecha */
/* Inicio de coincideBusqueda */
function coincideBusqueda(item, q) {
  if (!q) return true;
  return normalizarTexto(`${item.name || item.title || ''} ${item.venue_name || item.venue || ''} ${item.venue_city || ''} ${item.categoryLabel || ''} ${item.summary || ''}`).includes(q);
}
/* Fin de coincideBusqueda */

/* Inicio de visibles */
/* Categoría EXCLUSIVA en el mapa (v19): Museos solo museos (eventos +
   lugares de esa categoría), Carreras solo carreras, Bazares solo
   bazares, etc. En Todas va todo. Lugares permanentes no se esconden
   por Hoy/Mañana (solo el rango de fechas los excluye, como antes).
   Publicidad en el mapa: solo en Todas o si su categoría coincide
   (renderPines). events-scroll sigue SOLO publicidad.json. */
function visibles() {
  const q = normalizarTexto(textoBusca);
  if (showingOnlyFavorites) {
    return favorites.map(f => f.eventData || f).filter(Boolean)
      .filter(e => !favoritoYaPaso(e))
      .filter(e => filtroFecha !== 'range' || pasaFecha(e))
      .filter(e => coincideBusqueda(e, q) && pasaCiudad(e) && pasaCercaDeMi(e));
  }
  let lista = [];
  if (filtroCat === 'carreras') {
    lista = carreras.map(c => ({ ...c, _esCarrera: true }))
      .filter(c => esCarreraDemo(c) || pasaFecha(c));
  } else if (filtroCat === 'bazar') {
    lista = bazares.map(b => ({ ...b, _esBazar: true, category: 'bazar' }))
      .filter(b => bazarPasaFecha(b));
  } else if (filtroCat === 'rutas_comida') {
    lista = rutasComida.filter(r => r.active !== false)
      .map(r => ({ ...r, _esRutaComida: true, category: 'rutas_comida',
        venue_name: (r.stops || []).map(x => x.name).join(' → '), summary: r.summary || r.description || '' }));
  } else {
    lista = eventos.filter(e => pasaFecha(e) && (filtroCat === 'all' || e.category === filtroCat));
    if (filtroFecha !== 'range') {
      lista = lista.concat(lugares
        .filter(l => filtroCat === 'all' || l.category === filtroCat)
        .map(l => ({ ...l, _esLugar: true })));
    }
    if (filtroCat === 'all' && filtroFecha !== 'range') {
      lista = lista.concat(
        carreras.filter(c => esCarreraDemo(c) || pasaFecha(c)).map(c => ({ ...c, _esCarrera: true })),
        bazares.filter(b => bazarPasaFecha(b)).map(b => ({ ...b, _esBazar: true, category: 'bazar' })));
    }
  }
  lista = lista.filter(e => coincideBusqueda(e, q) && pasaCiudad(e) && pasaCercaDeMi(e));
  if (cercaDeMi) {
    return lista.sort((a, b) => (distanciaCercaDeMi(a) ?? Infinity) - (distanciaCercaDeMi(b) ?? Infinity));
  }
  return lista.sort((a, b) => ((b.is_sponsored ? 1 : 0) - (a.is_sponsored ? 1 : 0)) ||
    ((a.start_date || '9999') + (a.start_time || '')).localeCompare((b.start_date || '9999') + (b.start_time || '')));
}
/* Fin de visibles */
/* Inicio de listaPublicidadScroll */
/* Alan (16 dic): en events-scroll SOLO eventos/anuncios de
   publicidad.json; ningún otro evento debe aparecer en la lista.
   El mapa sigue usando visibles() con categoría/buscador/fecha.
   Para revertir: en renderLista() usar listaScroll = listaMapa. */
function listaPublicidadScroll() {
  const q = normalizarTexto(textoBusca);
  const lista = publicidad
    .filter(ad => ad && ad.active !== false)
    .filter(ad => filtroCat === 'all' || ad.category === filtroCat ||
      (filtroCat === 'events' && /publicidad/i.test(ad.categoryLabel || '')))
    .filter(ad => !ad.start_date || pasaFecha(ad))
    .filter(ad => coincideBusqueda(ad, q) && pasaCiudad(ad) && pasaCercaDeMi(ad))
    .map(ad => ({ ...ad, _esPublicidad: true, is_sponsored: true }));
  if (cercaDeMi) lista.sort((a, b) => (distanciaCercaDeMi(a) ?? Infinity) - (distanciaCercaDeMi(b) ?? Infinity));
  return lista;
}
/* Fin de listaPublicidadScroll */
/* Inicio de tarjeta */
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
      ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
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
        ${item._esCarrera && esCarreraDemo(item) ? `<span class="badge" style="background:#FEF3C7;color:#92400E">Demo · Próxima</span>` : ""}
        ${item._esRutaComida ? `<span class="badge" style="background:#FFEDD5;color:#9A3412">${(item.stops||[]).length} paradas · ${esc(item.cuisine||item.tipo||'comida')}</span>` : ""}
        ${item._esBazar ? `<span class="badge" style="background:#FEF3C7;color:#92400E">${item.tipo === 'tianguis' ? 'Tianguis' : 'Bazar'}${(item.dias||[]).length ? ' · ' + esc(item.dias.join(', ')) : ''}${item.horario ? ' · ' + esc(item.horario) : ''}</span>` : ""}
        ${item._esBazar && esBazarDemo(item) ? `<span class="badge" style="background:#FEF3C7;color:#92400E">Demo</span>` : ""}
        ${cercaDeMi && distanciaCercaDeMi(item) !== null ? `<span class="badge" style="background:#E6F2F0;color:#1D6A5E"><span class="ms" style="font-size:14px">near_me</span>${formatearDistanciaKm(distanciaCercaDeMi(item))}</span>` : ""}
        <span class="event-date-info card-date">${esc(item.start_date || '')}${item.start_time ? ' · ' + esc(item.start_time) : ''}</span>
      </div>
      <div class="event-action-buttons" style="display:flex;gap:8px;margin-top:10px">
        <button class="event-action-btn route-btn btn" data-route="${esc(item.id)}"><span class="ms">directions</span> Cómo llegar</button>
        <button class="event-action-btn share-btn btn" data-share="${esc(item.id)}"><span class="ms">share</span> Compartir</button>
        ${eventoPageUrl(item) ? `<a class="event-action-btn btn event-page-link" href="${esc(eventoPageUrl(item))}"><span class="ms">open_in_new</span> ${esc(paginaEtiqueta(item))}</a>` : ''}
      </div>
    </div>`;
  el.addEventListener("click", () => openEventDetail(item));
  el.querySelector('.fav-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleFavoriteById(item.id); });
  el.querySelector('[data-route]').addEventListener('click', (e) => { e.stopPropagation(); const c = coordsDe(item); if (c) openRoute(c.lat, c.lng, item.name); else toast('Este lugar no tiene coordenadas publicadas'); });
  el.querySelector('[data-share]').addEventListener('click', (e) => { e.stopPropagation(); shareEvent(item.id, item.name); });
  el.querySelector('.event-page-link')?.addEventListener('click', (e) => e.stopPropagation());
  return el;
}
/* Fin de tarjeta */
/* Inicio de renderLista */
/* events-scroll: solo publicidad.json (listaPublicidadScroll), salvo en
   la categoría Carreras, donde la lista muestra las carreras (la demo
   incluida) para poder abrir su detalle y tramos.
   Mapa: visibles() exclusivo por categoría. Conteo = lista mostrada. */
function renderLista() {
  const listaMapa = visibles();
  const listaScroll = filtroCat === "carreras" ? listaMapa : listaPublicidadScroll();
  const box = document.getElementById("list");
  actualizarBarraCercaDeMi(listaMapa.length);
  if (!box) { renderPines(listaMapa); return; }
  box.innerHTML = "";
  const count = document.getElementById("count");
  if (count) count.textContent = `${listaScroll.length} ${listaScroll.length === 1 ? "resultado" : "resultados"}`;
  renderSponsoredSticky(listaPublicidadScroll());
  if (!listaScroll.length) box.insertAdjacentHTML("beforeend",
    cercaDeMi
      ? `<p style="color:var(--text-2)">No hay anuncios en un radio de 5 km de tu ubicación${listaMapa.length ? `, pero en el mapa tienes ${listaMapa.length} lugar(es) cerca` : ''}. <button type="button" class="btn" onclick="quitarCercaDeMi()">Quitar radio</button></p>`
      : `<p style="color:var(--text-2)">${filtroCat === "carreras" ? "Por el momento no hay carreras para mostrar con esos filtros." : "Por el momento no hay anuncios para mostrar con esos filtros. En el mapa puedes seguir explorando eventos y lugares."}</p>`);
  for (const item of listaScroll) box.appendChild(tarjeta(item));
  renderPines(listaMapa);
}
/* Fin de renderLista */
/* Pines de tamaño CONSTANTE en pantalla a cualquier zoom (Alan, 16 dic):
   son marcadores HTML de px fijos en CSS y aquí se crean con
   pitchAlignment/rotationAlignment 'viewport', para que ni el zoom ni
   la inclinación del mapa los escalen. No hay ninguna escala por zoom
   (ni transform scale según zoom ni icon-size) en app.js/styles.css. */
/* Inicio de crearPinConstante */
function crearPinConstante(el, lng, lat) {
  return new maplibregl.Marker({ element: el, pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
    .setLngLat([lng, lat]).addTo(map);
}
/* Fin de crearPinConstante */
/* Inicio de renderPines */
/* Pines exclusivos por categoría: la lista ya viene filtrada por
   visibles(). Publicidad solo en Todas o si su categoría coincide.
   Rutas de carreras solo en Todas/Carreras y zonas de bazar solo en
   Todas/Bazares; fuera de ahí se ocultan (antes la ruta de carrera se
   quedaba pintada en cualquier categoría).
   Optimización: si la firma de pines no cambió, no se recrean. */
function renderPines(lista) {
  if (!map) return;
  const favView = showingOnlyFavorites;
  const soloRango = filtroFecha === 'range';
  const adsMapa = (!favView && !soloRango)
    ? publicidad.filter(a => a.active !== false && a.is_sponsored && coordsDe(a) &&
        (filtroCat === 'all' || a.category === filtroCat) &&
        coincideBusqueda(a, normalizarTexto(textoBusca)) && pasaCiudad(a) && pasaCercaDeMi(a))
    : [];
  const bazaresMapa = (!favView && (filtroCat === 'all' || filtroCat === 'bazar'))
    ? lista.filter(i => i._esBazar) : [];
  const carrerasMapa = (!favView && (filtroCat === 'all' || filtroCat === 'carreras'))
    ? carreras.filter(c => !soloRango || esCarreraDemo(c) || pasaFecha(c)) : [];
  // Capas GeoJSON: setData idempotente, sin duplicar fuentes/capas.
  if (carrerasMapa.length) pintarCarreras(map, carrerasMapa); else ocultarCarreras(map, carreras);
  if (bazaresMapa.length) pintarBazares(map, bazaresMapa); else ocultarBazares(map);
  pintarCirculoCercaDeMi();
  if (!favView && !soloRango) pintarRutasComida(lista);
  else pintarRutasComida([], true);

  const firma = JSON.stringify([
    filtroCat, filtroFecha, textoBusca, favView, ciudadFiltroActiva ? currentCity?.id : '',
    cercaDeMi ? [cercaDeMi.lat.toFixed(5), cercaDeMi.lng.toFixed(5)] : null,
    lista.map(i => [i.id, i.category, i.latitude, i.longitude, i.is_sponsored ? 1 : 0]),
    adsMapa.map(a => a.id),
  ]);
  if (firma === firmaPines) return; // nada cambió: pines intactos, sin parpadeo
  firmaPines = firma;
  markers.forEach((m) => m.remove()); markers = [];
  raceMarkers.forEach((m) => m.remove()); raceMarkers = [];
  const topes = { evento: 300, lugar: 200 };
  for (const item of lista) {
    const coordsItem = coordsDe(item); if (!coordsItem) continue;
    const tipoTope = item._esLugar ? 'lugar' : 'evento';
    if (!item._esCarrera && !item._esBazar && topes[tipoTope]-- <= 0) continue;
    const cat = catOf(item.category);
    const el = document.createElement("div");
    el.className = "pin" + (item._esLugar ? " lugar" : "") + (esHoy(item.start_date) ? " today" : "") +
      (item.is_sponsored ? " sponsored" : "") + (favView ? " fav-pin" : "") + (item._esBazar ? " bazar" : "");
    el.style.background = favView ? "#E11D48" : item.is_sponsored ? "#EAB308" : (item.color || cat.color);
    el.style.color = el.style.background;
    el.dataset.claro = ["#a8e0a8","#fffaaa","#a1dede","#f7b2dc","#cca300"].includes((item.color||cat.color||"").toLowerCase()) ? "1" : "";
    el.title = item.name || item.title || '';
    el.innerHTML = `<span class="ms">${favView ? 'favorite' : cat.icon}</span>` +
      (item._esBazar && esBazarDemo(item) ? '<span class="pin-demo-label">Demo</span>' : '');
    el.addEventListener("click", () => openEventDetail(item));
    markers.push(crearPinConstante(el, coordsItem.lng, coordsItem.lat));
  }
  for (const ad of adsMapa) {
    const el = document.createElement("div");
    el.className = "pin sponsored sponsored-ad"; el.style.background = "#EAB308"; el.style.color = "#EAB308";
    el.title = ad.name;
    el.innerHTML = `<span class="ms">campaign</span><span class="pin-ad-label">Patrocinado</span>`;
    el.addEventListener("click", () => abrirModalPublicidad(ad));
    const coordsAd = coordsDe(ad); markers.push(crearPinConstante(el, coordsAd.lng, coordsAd.lat));
  }
  for (const c of carrerasMapa) {
    if (tieneRuta(c)) {
      const pines = crearPinSalidaMeta(maplibregl, map, c);
      pines.forEach(m => { m.setPitchAlignment?.('viewport'); m.setRotationAlignment?.('viewport'); });
      raceMarkers.push(...pines);
    }
  }
}
/* Fin de renderPines */

/* Patrocinado fijo/sticky justo debajo de "Qué hacer", visible sin scroll.
   Solo anuncios de publicidad.json; ya no se duplica en el footer. */
/* Inicio de renderSponsoredSticky */
function renderSponsoredSticky(listaScroll) {
  const box = document.getElementById('sponsoredSticky'); if (!box) return;
  const fuente = Array.isArray(listaScroll) ? listaScroll : listaPublicidadScroll();
  const ads = fuente.slice(0, 1); // principal grande; debajo van las tarjetas de publicidad.json
  box.innerHTML = ads.map(ad => {
    const imgAd = imgSegura(ad.image_url || ad.image || ad.logo);
    return `<button type="button" class="sponsored-sticky-ad" data-sponsored-ad="${esc(ad.id)}" aria-label="Patrocinado: ${esc(ad.name)}">
      <span class="sponsored-sticky-media">${imgAd ? `<img src="${esc(imgAd)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="ms">campaign</span>'}</span>
      <span class="sponsored-sticky-text"><span class="sponsored-mini-label">Patrocinado</span><strong>${esc(ad.name)}</strong>${ad.summary ? `<small>${esc(ad.summary)}</small>` : ''}</span>
      <span class="ms sponsored-sticky-chevron">chevron_right</span></button>`;
  }).join('');
  box.style.display = ads.length ? '' : 'none';
  box.querySelectorAll('[data-sponsored-ad]').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const ad = publicidad.find(a => String(a.id) === b.dataset.sponsoredAd); if (ad) abrirModalPublicidad(ad);
  }));
}
/* Fin de renderSponsoredSticky */
const renderFooterAds = renderSponsoredSticky; // compatibilidad: ya no hay ads en el footer
let foodRouteMarkers = [];
/* Inicio de pintarRutasComida */
/* Rutas de comida en el mapa: pin principal de la ruta (su latitude/
   longitude) en Todas y en Rutas de comida, pines numerados de cada
   parada con coordenadas y línea punteada si hay 2+ paradas. Sin
   coordenadas válidas no hay pin (nunca 0,0). Son permanentes: el
   filtro Hoy no las esconde. */
function pintarRutasComida(listaVisible, ocultar = false) {
  foodRouteMarkers.forEach(m => m.remove()); foodRouteMarkers = [];
  const quitarLinea = () => {
    if (map?.isStyleLoaded?.()) {
      try {
        if (map.getLayer('rutas-comida-linea')) map.removeLayer('rutas-comida-linea');
        if (map.getSource('rutas-comida')) map.removeSource('rutas-comida');
      } catch (e) {}
    }
  };
  if (!map || ocultar || (filtroCat !== 'all' && filtroCat !== 'rutas_comida')) { quitarLinea(); return; }
  const rutas = filtroCat === 'rutas_comida' && Array.isArray(listaVisible)
    ? listaVisible.filter(r => r._esRutaComida || r.category === 'rutas_comida')
    : rutasComida.filter(r => r.active !== false);
  const features = [];
  for (const ruta of rutas) {
    const paradas = (ruta.stops || [])
      .map(stop => ({ stop, coords: coordsDe(stop) }))
      .filter(x => x.coords);
    if (paradas.length >= 2) {
      features.push({ type: 'Feature', properties: { id: ruta.id, name: ruta.name },
        geometry: { type: 'LineString', coordinates: paradas.map(x => [x.coords.lng, x.coords.lat]) } });
    }
    // Pin principal: en Todas lo pinta esta función; en Rutas de comida
    // ya lo pinta renderPines desde la lista (sin duplicar).
    const coordsRuta = coordsDe(ruta);
    if (filtroCat === 'all' && coordsRuta) {
      const el = document.createElement('div');
      el.className = 'pin ruta-comida' + (ruta.is_sponsored ? ' sponsored' : '');
      el.style.background = ruta.is_sponsored ? '#EAB308' : (ruta.color || '#EA580C');
      el.style.color = el.style.background;
      el.title = ruta.name || 'Ruta de comida';
      el.innerHTML = `<span class="ms">restaurant</span>${ruta.is_sponsored ? '<span class="pin-ad-label">Patrocinado</span>' : ''}`;
      el.addEventListener('click', () => openEventDetail({ ...ruta, _esRutaComida: true, category: 'rutas_comida' }));
      foodRouteMarkers.push(crearPinConstante(el, coordsRuta.lng, coordsRuta.lat));
    }
    paradas.forEach(({ stop, coords }, i) => {
      const el = document.createElement('div');
      const patrocinada = !!(stop.is_sponsored || ruta.is_sponsored);
      el.className = 'food-stop-pin' + (patrocinada ? ' sponsored' : '');
      el.innerHTML = `<b>${i + 1}</b>${patrocinada ? '<span>Patrocinado</span>' : ''}`;
      el.title = stop.name || '';
      el.addEventListener('click', () => openEventDetail({
        ...stop, id: stop.id || `${ruta.id}-${i}`, _rutaId: ruta.id, _esRutaComida: true,
        category: 'rutas_comida', categoryLabel: stop.categoryLabel || 'Ruta de comida',
        latitude: coords.lat, longitude: coords.lng,
        venue_name: stop.venue_name || stop.name || ruta.name,
        venue_city: stop.venue_city || ruta.venue_city || 'Guadalajara',
        summary: stop.summary || stop.descripcion || ruta.summary || '',
        is_sponsored: patrocinada,
      }));
      foodRouteMarkers.push(crearPinConstante(el, coords.lng, coords.lat));
    });
  }
  if (!features.length) { quitarLinea(); return; }
  if (map.isStyleLoaded?.()) {
    try {
      const data = { type: 'FeatureCollection', features };
      if (map.getSource('rutas-comida')) map.getSource('rutas-comida').setData(data);
      else map.addSource('rutas-comida', { type: 'geojson', data });
      if (!map.getLayer('rutas-comida-linea')) {
        map.addLayer({ id: 'rutas-comida-linea', type: 'line', source: 'rutas-comida',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#EA580C', 'line-width': 5, 'line-dasharray': [2, 1.5] } });
      }
    } catch (e) {}
  }
}
/* Fin de pintarRutasComida */


/* ---------- Actividad, asistencia y calificaciones (v19) ----------
   Worker (misma base CLOUDFLARE_PUSH_URL de js/push-client.js):
   GET/POST /actividad, GET/POST /calificaciones. Si el Worker no
   responde o aún no tiene las rutas, todo queda en localStorage:
   2dtoday_actividad_v1, 2dtoday_calificaciones_v1,
   2dtoday_asistencias_v1, 2dtoday_nombre_v1. */
const ACTIVIDAD_KEY = '2dtoday_actividad_v1';
const CALIFICACIONES_KEY = '2dtoday_calificaciones_v1';
const ASISTENCIAS_KEY = '2dtoday_asistencias_v1';
const NOMBRE_KEY = '2dtoday_nombre_v1';
/* Inicio de leerLocalJson */
function leerLocalJson(clave, fallback) {
  try { const v = JSON.parse(localStorage.getItem(clave) || 'null'); return v ?? fallback; }
  catch (e) { return fallback; }
}
/* Fin de leerLocalJson */
/* Inicio de guardarLocalJson */
function guardarLocalJson(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
}
/* Fin de guardarLocalJson */
/* Inicio de nombreUsuario */
function nombreUsuario(pedir = false) {
  let nombre = '';
  try { nombre = localStorage.getItem(NOMBRE_KEY) || ''; } catch (e) {}
  if (!nombre && pedir) {
    nombre = (window.prompt('¿Cómo te llamas? Se mostrará en la actividad y tus calificaciones.') || '').trim();
    if (nombre) { try { localStorage.setItem(NOMBRE_KEY, nombre); } catch (e) {} }
  }
  return nombre || 'Un visitante';
}
/* Fin de nombreUsuario */
/* Inicio de tipoDeItem */
function tipoDeItem(item) {
  if (item?._esBazar || item?.category === 'bazar') return 'bazar';
  if (item?._esCarrera || item?.route) return 'carrera';
  if (item?._esRutaComida || item?._rutaId) return 'ruta';
  if (item?._esPublicidad) return 'publicidad';
  if (item?._esLugar || lugares.some(l => String(l.id) === String(item?.id))) return 'lugar';
  return 'evento';
}
/* Fin de tipoDeItem */
/* Inicio de publicarActividad */
async function publicarActividad(accion, item) {
  if (!item?.id) return;
  const registro = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nombre: nombreUsuario(false), accion,
    itemId: String(item.id), itemNombre: item.name || item.title || 'Evento',
    tipo: tipoDeItem(item), fecha: new Date().toISOString(),
  };
  const local = leerLocalJson(ACTIVIDAD_KEY, []);
  if (Array.isArray(local)) guardarLocalJson(ACTIVIDAD_KEY, [registro, ...local].slice(0, 100));
  try {
    await fetch(`${CLOUDFLARE_PUSH_URL}/actividad`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: registro.nombre, accion, itemId: registro.itemId,
        itemNombre: registro.itemNombre, tipo: registro.tipo }),
    });
  } catch (e) { /* queda en localStorage */ }
}
/* Fin de publicarActividad */
/* Inicio de textoActividad */
function textoActividad(a) {
  const verbos = { 'va-a-asistir': 'va a asistir a', 'asistio': 'asistió a',
    'califico': 'calificó', 'reseno': 'reseñó' };
  return `${a.nombre || 'Alguien'} ${verbos[a.accion] || a.accion || 'visitó'} ${a.itemNombre || 'un lugar'}`;
}
/* Fin de textoActividad */
/* Inicio de cargarActividad */
async function cargarActividad() {
  const local = leerLocalJson(ACTIVIDAD_KEY, []);
  let remota = [];
  try {
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/actividad`, { cache: 'no-store' });
    if (r.ok) { const d = await r.json(); remota = Array.isArray(d?.actividad) ? d.actividad : []; }
  } catch (e) { /* solo local */ }
  const vistos = new Set(), lista = [];
  for (const a of [...remota, ...(Array.isArray(local) ? local : [])]) {
    const clave = a.id || `${a.fecha}|${a.nombre}|${a.accion}|${a.itemId}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave); lista.push(a);
  }
  return lista.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 50);
}
/* Fin de cargarActividad */
/* Inicio de renderActividad */
async function renderActividad() {
  const box = document.getElementById('actividadList');
  if (!box) return;
  const lista = await cargarActividad();
  box.innerHTML = lista.length
    ? lista.map(a => `<div class="actividad-item"><span class="ms">${a.accion === 'califico' ? 'star' : a.accion === 'asistio' ? 'check_circle' : 'favorite'}</span>
        <div><b>${esc(textoActividad(a))}</b>${a.fecha ? `<small>${esc(new Date(a.fecha).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small>` : ''}</div></div>`).join('')
    : '<p class="actividad-empty">Todavía no hay actividad. Da favorito, asiste y califica para que aparezca aquí.</p>';
}
/* Fin de renderActividad */
/* Inicio de toggleActividadPanel */
function toggleActividadPanel(event) {
  if (event) event.stopPropagation();
  const panel = document.getElementById('actividadPanel');
  if (!panel) return;
  const abrir = !panel.classList.contains('open');
  if (abrir) { closeAllPanels('actividad'); renderActividad(); }
  panel.classList.toggle('open', abrir);
  document.getElementById('actividadBtn')?.setAttribute('aria-expanded', String(abrir));
}
/* Fin de toggleActividadPanel */
/* Inicio de asistenciasLocales */
// Tolera array de ids/objetos u objeto {itemId:...} (Perfect Day
// comparte 2dtoday_asistencias_v1).
function asistenciasLocales() {
  const datos = leerLocalJson(ASISTENCIAS_KEY, []);
  if (Array.isArray(datos)) return datos.map(a => typeof a === 'object' && a !== null
    ? { ...a, itemId: String(a.itemId ?? a.id ?? '') } : { itemId: String(a) });
  if (datos && typeof datos === 'object') return Object.entries(datos)
    .map(([itemId, v]) => ({ ...(typeof v === 'object' && v !== null ? v : {}), itemId: String(itemId) }));
  return [];
}
/* Fin de asistenciasLocales */
/* Inicio de yaAsistio */
function yaAsistio(item) {
  return asistenciasLocales().some(a => a.itemId === String(item?.id));
}
/* Fin de yaAsistio */
/* Inicio de registrarAsistencia */
function registrarAsistencia(item) {
  if (yaAsistio(item)) return;
  const lista = asistenciasLocales();
  lista.push({ itemId: String(item.id), itemNombre: item.name || item.title || '',
    tipo: tipoDeItem(item), fecha: new Date().toISOString() });
  guardarLocalJson(ASISTENCIAS_KEY, lista);
  publicarActividad('asistio', item);
}
/* Fin de registrarAsistencia */
/* Inicio de ventanaAsistenciaAbierta */
// Eventos/carreras: durante su ventana (2 h antes del inicio hasta el
// fin; sin hora de fin, hasta el fin del día). Lugares y bazares
// recurrentes: cualquier momento (manda el GPS cercano).
function ventanaAsistenciaAbierta(item) {
  const tipo = tipoDeItem(item);
  if (tipo === 'lugar' || tipo === 'bazar' || tipo === 'ruta') return true;
  if (!item.start_date) return true;
  const ahora = new Date();
  const inicio = new Date(`${item.start_date}T${item.start_time || '00:00'}:00-06:00`);
  const fin = new Date(`${item.end_date || item.start_date}T${item.end_time || '23:59'}:00-06:00`);
  return ahora >= new Date(inicio.getTime() - 2 * 3600000) && ahora <= fin;
}
/* Fin de ventanaAsistenciaAbierta */
/* Inicio de marcarAsistencia */
async function marcarAsistencia(item) {
  const coords = coordsDe(item);
  if (!coords) { toast('Este lugar no tiene coordenadas para comprobar tu asistencia'); return false; }
  if (!ventanaAsistenciaAbierta(item)) {
    toast('La asistencia se registra durante el evento, estando en el lugar'); return false;
  }
  let pos;
  try { pos = await obtenerUbicacionUsuario(); }
  catch (e) { toast('Activa tu ubicación para registrar que estás aquí'); return false; }
  const metros = distanciaKmEntre(pos, coords) * 1000;
  if (metros > 300) {
    toast(`Estás a ${formatearDistanciaKm(metros / 1000)}; acércate a menos de 300 m para registrar tu asistencia`);
    return false;
  }
  nombreUsuario(true);
  registrarAsistencia(item);
  toast('¡Asistencia registrada! Ya puedes calificar con estrellas');
  return true;
}
/* Fin de marcarAsistencia */
/* Inicio de calificacionesLocales */
function calificacionesLocales(itemId) {
  const datos = leerLocalJson(CALIFICACIONES_KEY, {});
  const valor = datos?.[String(itemId)];
  if (Array.isArray(valor)) return valor.filter(c => Number(c?.estrellas) >= 1);
  if (valor && Number(valor.total) > 0) return [{ estrellas: Number(valor.promedio) || 0, _agregado: Number(valor.total) }];
  return [];
}
/* Fin de calificacionesLocales */
/* Inicio de promedioLocal */
function promedioLocal(itemId) {
  const lista = calificacionesLocales(itemId);
  const total = lista.reduce((n, c) => n + (c._agregado || 1), 0);
  if (!total) return { promedio: 0, total: 0 };
  const suma = lista.reduce((n, c) => n + Number(c.estrellas || 0) * (c._agregado || 1), 0);
  return { promedio: suma / total, total };
}
/* Fin de promedioLocal */
/* Inicio de cargarPromedio */
async function cargarPromedio(item) {
  try {
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/calificaciones?itemId=${encodeURIComponent(String(item.id))}`, { cache: 'no-store' });
    if (r.ok) {
      const d = await r.json();
      if (Number(d?.total) > 0) return { promedio: Number(d.promedio) || 0, total: Number(d.total) };
    }
  } catch (e) { /* promedio local */ }
  return promedioLocal(item.id);
}
/* Fin de cargarPromedio */
/* Inicio de calificarItem */
async function calificarItem(item, estrellas) {
  if (!yaAsistio(item)) { toast('Primero registra tu asistencia para calificar'); return; }
  const nombre = nombreUsuario(true);
  const datos = leerLocalJson(CALIFICACIONES_KEY, {});
  const previas = Array.isArray(datos[String(item.id)]) ? datos[String(item.id)] : [];
  datos[String(item.id)] = [...previas.filter(c => c.nombre !== nombre),
    { estrellas, nombre, fecha: new Date().toISOString() }];
  guardarLocalJson(CALIFICACIONES_KEY, datos);
  publicarActividad('califico', item);
  try {
    await fetch(`${CLOUDFLARE_PUSH_URL}/calificaciones`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: String(item.id), estrellas, nombre }),
    });
  } catch (e) { /* queda en localStorage */ }
  toast(`Calificaste con ${estrellas} estrella${estrellas === 1 ? '' : 's'}`);
  actualizarSeccionCalificacion(item);
}
/* Fin de calificarItem */
/* Inicio de htmlCalificacion */
function htmlCalificacion(item) {
  const asistio = yaAsistio(item);
  const mia = calificacionesLocales(item.id).find(c => c.nombre === nombreUsuario(false))?.estrellas || 0;
  return `<div class="event-detail-section-title">CALIFICACIÓN</div>
    <div class="rating-box" data-rating-box>
      <div class="rating-summary" data-rating-summary><span class="ms">star</span> Cargando promedio…</div>
      <div class="rating-stars" role="radiogroup" aria-label="Calificar con estrellas">
        ${[1,2,3,4,5].map(n => `<button type="button" class="rating-star ${n <= mia ? 'active' : ''}" data-star="${n}" ${asistio ? '' : 'disabled aria-disabled="true"'} aria-label="${n} estrella${n === 1 ? '' : 's'}"><span class="ms">${n <= mia ? 'star' : 'star_border'}</span></button>`).join('')}
      </div>
      ${asistio
        ? '<p class="rating-note">Asistencia registrada: toca las estrellas para calificar.</p>'
        : `<p class="rating-note">Las estrellas se activan cuando asistes: estando en el lugar (GPS a menos de 300 m) o desde tu Perfect Day.</p>
           <button type="button" class="btn primary rating-asistir" data-asistir><span class="ms">where_to_vote</span>Ya asistí / Estoy aquí</button>`}
    </div>`;
}
/* Fin de htmlCalificacion */
/* Inicio de actualizarSeccionCalificacion */
function actualizarSeccionCalificacion(item) {
  const box = document.querySelector('[data-rating-box]');
  if (!box || String(currentOpenEvent?.id) !== String(item.id)) return;
  const contenedor = box.parentElement;
  const tmp = document.createElement('div');
  tmp.innerHTML = htmlCalificacion(item);
  box.replaceWith(tmp.querySelector('[data-rating-box]'));
  instalarCalificacion(item, contenedor);
}
/* Fin de actualizarSeccionCalificacion */
/* Inicio de instalarCalificacion */
function instalarCalificacion(item, raiz = document) {
  raiz.querySelector('[data-asistir]')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (await marcarAsistencia(item)) actualizarSeccionCalificacion(item);
  });
  raiz.querySelectorAll('[data-star]').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation(); calificarItem(item, Number(b.dataset.star));
  }));
  cargarPromedio(item).then(({ promedio, total }) => {
    const el = document.querySelector('[data-rating-summary]');
    if (el && String(currentOpenEvent?.id) === String(item.id)) {
      el.innerHTML = total
        ? `<span class="ms">star</span> <b>${promedio.toFixed(1)}</b> · ${total} calificación${total === 1 ? '' : 'es'}`
        : '<span class="ms">star_border</span> Sin calificaciones todavía';
    }
  });
}
/* Fin de instalarCalificacion */

/* ---------- Detalle de negocio tipo Google Maps + bazar ---------- */
/* Inicio de minutosDeHora */
function minutosDeHora(texto) {
  const m = String(texto || '').match(/(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
/* Fin de minutosDeHora */
/* Inicio de estadoHorario */
// Soporta hours:{lunes:"09:00-18:00"} , {mon:{open,close}}, {mon:"24h"},
// {mon:null} y texto. Devuelve {abierto:true|false|null, texto}.
function estadoHorario(item, ahora = new Date()) {
  const claves = [['domingo','sun'],['lunes','mon'],['martes','tue'],['miercoles','wed'],
    ['jueves','thu'],['viernes','fri'],['sabado','sat']][ahora.getDay()];
  const nombres = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const evaluar = (valor) => {
    if (valor === null || valor === undefined || valor === '') return { abierto: false, texto: 'Cerrado hoy' };
    if (typeof valor === 'object') {
      const abre = minutosDeHora(valor.open || valor.abre), cierra = minutosDeHora(valor.close || valor.cierra);
      if (abre === null || cierra === null) return { abierto: null, texto: '' };
      const abierto = cierra > abre ? (minutosAhora >= abre && minutosAhora < cierra)
        : (minutosAhora >= abre || minutosAhora < cierra);
      return { abierto, texto: `${valor.open || valor.abre}–${valor.close || valor.cierra}` };
    }
    const texto = String(valor).trim();
    if (/24\s*h|24 horas/i.test(texto)) return { abierto: true, texto: 'Abierto 24 horas' };
    if (/cerrado/i.test(texto)) return { abierto: false, texto: 'Cerrado hoy' };
    const rangos = [...texto.matchAll(/(\d{1,2}:\d{2})\s*[-–a]\s*(\d{1,2}:\d{2})/g)];
    if (!rangos.length) return { abierto: null, texto };
    const abierto = rangos.some(([, a, c]) => {
      const abre = minutosDeHora(a), cierra = minutosDeHora(c);
      return cierra > abre ? (minutosAhora >= abre && minutosAhora < cierra)
        : (minutosAhora >= abre || minutosAhora < cierra);
    });
    return { abierto, texto };
  };
  if (item.hours && typeof item.hours === 'object') {
    const hoy = claves.map(k => item.hours[k]).find(v => v !== undefined);
    if (hoy !== undefined) {
      const estado = evaluar(hoy);
      return { ...estado, texto: estado.texto ? `${nombres[ahora.getDay()]}: ${estado.texto}` : estado.texto };
    }
  }
  const textoHorario = typeof item.hours === 'string' ? item.hours : (item.horario || '');
  if (textoHorario) return evaluar(textoHorario);
  return { abierto: null, texto: '' };
}
/* Fin de estadoHorario */
/* Inicio de htmlNegocio */
function htmlNegocio(item) {
  const telefono = item.telefono || item.phone || '';
  const whatsapp = item.whatsapp || '';
  const web = item.web || item.website || '';
  const redes = [];
  if (Array.isArray(item.redes)) redes.push(...item.redes.map(r => typeof r === 'string' ? r : (r.url || r.nombre || '')).filter(Boolean));
  else if (item.redes && typeof item.redes === 'object') redes.push(...Object.entries(item.redes).map(([k, v]) => `${k}: ${v}`));
  for (const clave of ['instagram','facebook','tiktok']) if (item[clave]) redes.push(`${clave}: ${item[clave]}`);
  const estado = estadoHorario(item);
  const dias = Array.isArray(item.dias) ? item.dias.join(', ') : (item.dias || '');
  if (!telefono && !whatsapp && !web && !redes.length && !estado.texto && !dias) return '';
  const fila = (icono, contenido) => `<div class="negocio-row"><span class="ms">${icono}</span><div>${contenido}</div></div>`;
  let html = '<div class="event-detail-section-title">NEGOCIO</div><div class="negocio-box">';
  if (estado.texto || estado.abierto !== null) {
    html += fila('schedule', `${estado.abierto === true ? '<b class="abierto-ahora">Abierto ahora</b>'
      : estado.abierto === false ? '<b class="cerrado-ahora">Cerrado</b>' : ''}${estado.texto ? ` · ${esc(estado.texto)}` : ''}`);
  }
  if (dias) html += fila('calendar_month', esc(dias));
  if (telefono) html += fila('call', `<a href="tel:${esc(String(telefono).replace(/[^+\d]/g, ''))}">${esc(telefono)}</a>`);
  if (whatsapp) html += fila('chat', `<a href="https://wa.me/${esc(String(whatsapp).replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp ${esc(whatsapp)}</a>`);
  if (web) html += fila('language', `<a href="${esc(/^https?:\/\//.test(web) ? web : 'https://' + web)}" target="_blank" rel="noopener">${esc(web)}</a>`);
  for (const red of redes) html += fila('share', esc(red));
  return html + '</div>';
}
/* Fin de htmlNegocio */
/* Inicio de htmlBazar */
function htmlBazar(item) {
  if (!(item._esBazar || item.category === 'bazar')) return '';
  const calles = (item.streets || []).filter(t => t?.name);
  let html = `<div class="event-detail-section-title">${item.tipo === 'tianguis' ? 'TIANGUIS' : 'BAZAR'}</div>`;
  if (esBazarDemo(item)) html += '<p><span class="badge" style="background:#FEF3C7;color:#92400E">Demo</span></p>';
  if ((item.dias || []).length || item.horario) {
    html += `<p><b>Días:</b> ${esc((item.dias || []).join(', ') || 'Por confirmar')}${item.horario ? `<br><b>Horario:</b> ${esc(item.horario)}` : ''}</p>`;
  }
  if (item.start_street || item.end_street) {
    html += `<p><b>Zona:</b> de ${esc(item.start_street || '—')} a ${esc(item.end_street || '—')}</p>`;
  }
  if (calles.length) {
    html += `<div class="route-segments">${calles.map(t => `
      <div class="route-seg"><b>${esc(t.name)}</b><span>${esc(t.from || '')} → ${esc(t.to || '')}</span></div>`).join('')}</div>`;
  }
  return html;
}
/* Fin de htmlBazar */
/* Inicio de renderSlotMapa */
// Slot "mapa-banner" de espacios-publicitarios.json; sin vender o sin
// archivo: placeholder que abre el modal de publicidad.
function renderSlotMapa() {
  const box = document.getElementById('mapaBannerSlot');
  if (!box) return;
  const slot = espaciosPublicitarios.find(s => s?.id === 'mapa-banner');
  const vendido = slot && slot.activo !== false && (slot.anunciante || slot.imagen || slot.titulo);
  if (!vendido) {
    box.innerHTML = `<button type="button" class="mapa-banner-placeholder" onclick="openAdsModal()">
      <span class="ms">campaign</span><span>Espacio publicitario disponible</span></button>`;
    return;
  }
  const img = imgSegura(slot.imagen);
  const contenido = `${img ? `<img src="${esc(img)}" alt="${esc(slot.titulo || slot.anunciante || '')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
    ${slot.titulo || slot.texto ? `<span class="mapa-banner-texto"><b>${esc(slot.titulo || slot.anunciante || '')}</b>${slot.texto ? `<small>${esc(slot.texto)}</small>` : ''}</span>` : ''}`;
  box.innerHTML = slot.url
    ? `<a class="mapa-banner-ad" href="${esc(slot.url)}" target="_blank" rel="noopener sponsored">${contenido}</a>`
    : `<div class="mapa-banner-ad">${contenido}</div>`;
}
/* Fin de renderSlotMapa */

/* ---------- Modal de detalle EXACTO como la imagen/original ---------- */
/* Inicio de openEventDetail */
function openEventDetail(item) {
  closeAllPanels('event');
  currentOpenEvent = item;
  const modal = document.getElementById('eventDetailModal');
  const hero = document.getElementById('eventDetailHero');
  const body = document.getElementById('eventDetailBody');
  const footer = document.getElementById('eventDetailFooter');
  const cat = catOf(item.category);
  const img = imgSegura(item.image_url || item.image);
  hero.innerHTML = img
    ? `<img src="${esc(img)}" alt="${esc(item.name || item.title || '')}" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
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
  if (cercaDeMi && distanciaCercaDeMi(item) !== null) html += `<div class="event-detail-meta-row"><span class="ms">near_me</span>
    <div><strong>A ${formatearDistanciaKm(distanciaCercaDeMi(item))} de ti</strong></div></div>`;
  if (item.start_date) html += `<div class="event-detail-meta-row"><span class="ms">calendar_today</span>
    <div><strong>${esc(item.start_date)}${item.start_time ? ' · ' + esc(item.start_time) : ''}${item.end_time ? ' – ' + esc(item.end_time) : ''}</strong></div></div>`;
  html += `</div>`;
  const coordsDetalle = coordsDe(item);
  if (coordsDetalle) {
    html += `<div class="event-detail-actions-row">
      <button class="event-detail-action-btn route-btn" data-detail-route><span class="ms">directions</span> Cómo llegar</button>
      <button class="event-detail-action-btn map-route-btn" data-detail-map-route><span class="ms">route</span> Ruta</button>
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
  if (item.is_sponsored) html += `<p><span class="badge sponsored">Patrocinado</span></p>`;
  html += htmlBazar(item);
  html += htmlNegocio(item);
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
  if (item._esRutaComida || item._rutaId) {
    const enlaceResenas = new URL(`gastronomia/?lugar=${encodeURIComponent(String(item.id ?? ''))}`, APP_ROOT).href;
    html += `<p class="event-source-link"><a href="${esc(enlaceResenas)}">Ver ficha y reseñas en Gastronomía</a></p>`;
  }
  if (item.url || eventoPageUrl(item)) html += `<p class="event-source-link">${item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener">Más información en la fuente oficial</a>` : ''}${item.url && eventoPageUrl(item) ? ' · ' : ''}${eventoPageUrl(item) ? `<a href="${esc(eventoPageUrl(item))}">${esc(paginaEtiqueta(item))}</a>` : ''}</p>`;
  html += htmlCalificacion(item);
  html += `<div class="modal-actions"><button class="btn" data-avisar="${esc(item.id)}"><span class="ms">notifications</span>Avísame</button></div>`;
  body.innerHTML = html;
  const paginaEvento = eventoPageUrl(item);
  footer.innerHTML = paginaEvento
    ? `<a href="${esc(paginaEvento)}" class="event-detail-cta"><span class="ms fill">confirmation_number</span><span>Más Detalles</span></a>`
    : item.url
    ? `<a href="${esc(item.url)}" target="_blank" rel="noopener" class="event-detail-cta"><span class="ms fill">confirmation_number</span><span>Más Detalles</span></a>`
    : `<button class="event-detail-cta disabled" disabled><span class="ms">link_off</span><span>Más Detalles</span></button>`;
  body.querySelector('[data-detail-route]')?.addEventListener('click', (e) => { e.stopPropagation(); const c = coordsDe(item); if (c) openRoute(c.lat, c.lng, item.name); });
  body.querySelector('[data-detail-map-route]')?.addEventListener('click', (e) => { e.stopPropagation(); const c = coordsDe(item); if (c) openMapRoutePicker(c.lat, c.lng, item.name || item.title); });
  body.querySelector('[data-detail-share]')?.addEventListener('click', (e) => { e.stopPropagation(); shareEvent(item.id, item.name); });
  body.querySelectorAll('.route-seg').forEach(b => b.addEventListener('click', () => {
    resaltarTramo(map, b.dataset.carrera, +b.dataset.tramo); toast('Tramo resaltado en amarillo en el mapa');
  }));
  instalarCalificacion(item, body);
  body.querySelector('[data-avisar]')?.addEventListener('click', async () => {
    const r = await activarAvisos(eventoParaPush(item));
    toast(r.ok ? 'Aviso activado para este evento' : (r.error || 'No se pudo activar el aviso'));
  });
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}
/* Fin de openEventDetail */
const abrirModal = openEventDetail;
/* Inicio de openEventDetailById */
function openEventDetailById(id) { const item = buscarItem(id); if (item) openEventDetail({ ...item, _esCarrera: !!item.route, _esBazar: item.category === 'bazar' }); }
/* Fin de openEventDetailById */
/* Inicio de closeEventDetail */
function closeEventDetail() {
  document.getElementById('eventDetailModal')?.classList.remove('open');
  document.body.style.overflow = ''; currentOpenEvent = null;
}
/* Fin de closeEventDetail */

/* ---------- Ruta / compartir (original) ---------- */
/* Inicio de openRoute */
function openRoute(lat, lng, title) {
  const coords = coordenadasValidas(lat, lng);
  if (!coords) { toast('Este lugar no tiene coordenadas publicadas'); return; }
  lat = coords.lat; lng = coords.lng;
  closeAllPanels('route');
  routeTarget = { lat, lng, title };
  const sub = document.getElementById('routePickerSubtitle');
  if (sub) sub.textContent = title ? `Ruta a ${title}` : 'Elige tu app de navegación';
  const apple = document.getElementById('appleMapsOption');
  if (apple) apple.style.display = /iPhone|iPad|Mac/.test(navigator.userAgent) ? '' : 'none';
  document.getElementById('routePickerModal')?.classList.add('open');
}
/* Fin de openRoute */
/* Inicio de closeRoutePicker */
function closeRoutePicker() { document.getElementById('routePickerModal')?.classList.remove('open'); }
/* Fin de closeRoutePicker */
/* Inicio de executeRoute */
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
/* Fin de executeRoute */

/* ---------- Ruta en el mapa de la app (OSRM público, sin clave) ----------
   A pie:  https://router.project-osrm.org/route/v1/foot/{lng},{lat};{lng},{lat}?overview=full&geometries=geojson
   Carro:  https://router.project-osrm.org/route/v1/driving/{lng},{lat};{lng},{lat}?overview=full&geometries=geojson
   Origen: geolocalización del usuario; si no da permiso, centro del mapa
   como inicio o el Cómo llegar externo de siempre. */
/* Inicio de openMapRoutePicker */
function openMapRoutePicker(lat, lng, title) {
  const coordsRutaMapa = coordenadasValidas(lat, lng);
  if (!coordsRutaMapa) { toast('Este lugar no tiene coordenadas para dibujar la ruta'); return; }
  lat = coordsRutaMapa.lat; lng = coordsRutaMapa.lng;
  closeAllPanels('maproute'); // se abre sobre el detalle, como Cómo llegar
  mapRouteTarget = { lat, lng, title: title || 'este lugar' };
  const sub = document.getElementById('mapRouteSubtitle');
  if (sub) sub.textContent = `Ruta en el mapa a ${mapRouteTarget.title}`;
  mostrarEstadoRutaEnMapa('');
  document.getElementById('mapRouteModal')?.classList.add('open');
}
/* Fin de openMapRoutePicker */
/* Inicio de closeMapRoutePicker */
function closeMapRoutePicker() { document.getElementById('mapRouteModal')?.classList.remove('open'); }
/* Fin de closeMapRoutePicker */
/* Inicio de mostrarEstadoRutaEnMapa */
function mostrarEstadoRutaEnMapa(html) {
  const box = document.getElementById('mapRouteStatus');
  if (!box) return;
  box.innerHTML = html || '';
  box.hidden = !html;
}
/* Fin de mostrarEstadoRutaEnMapa */
/* Inicio de mostrarErrorRutaEnMapa */
function mostrarErrorRutaEnMapa(mensaje, ofrecerCentro) {
  mostrarEstadoRutaEnMapa(`<p>${esc(mensaje)}</p><div class="map-route-status-actions">
    ${ofrecerCentro ? '<button type="button" class="btn primary" onclick="usarCentroMapaComoInicio()"><span class="ms">map</span>Usar centro del mapa como inicio</button>' : ''}
    <button type="button" class="btn" onclick="abrirComoLlegarDesdeRuta()"><span class="ms">directions</span>Cómo llegar</button>
  </div>`);
}
/* Fin de mostrarErrorRutaEnMapa */
/* Inicio de abrirComoLlegarDesdeRuta */
function abrirComoLlegarDesdeRuta() {
  if (mapRouteTarget) openRoute(mapRouteTarget.lat, mapRouteTarget.lng, mapRouteTarget.title);
}
/* Fin de abrirComoLlegarDesdeRuta */
/* Inicio de obtenerUbicacionUsuario */
function obtenerUbicacionUsuario() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('sin-geolocalizacion')); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 });
  });
}
/* Fin de obtenerUbicacionUsuario */
/* Inicio de elegirModoRutaEnMapa */
async function elegirModoRutaEnMapa(modo) {
  if (!mapRouteTarget) return closeMapRoutePicker();
  pendingMapRouteMode = modo === 'driving' ? 'driving' : 'foot';
  mostrarEstadoRutaEnMapa('<p>Buscando tu ubicación…</p>');
  let origen;
  try {
    origen = await obtenerUbicacionUsuario();
  } catch (e) {
    mostrarErrorRutaEnMapa('No pudimos obtener tu ubicación. Revisa el permiso de ubicación de tu navegador, o traza la ruta desde el centro del mapa.', true);
    return;
  }
  await dibujarRutaEnMapa(origen, pendingMapRouteMode);
}
/* Fin de elegirModoRutaEnMapa */
/* Inicio de usarCentroMapaComoInicio */
async function usarCentroMapaComoInicio() {
  if (!map || !mapRouteTarget) { mostrarErrorRutaEnMapa('El mapa todavía no está listo. Inténtalo en un momento o usa Cómo llegar.', false); return; }
  const centro = map.getCenter();
  await dibujarRutaEnMapa({ lat: centro.lat, lng: centro.lng }, pendingMapRouteMode);
}
/* Fin de usarCentroMapaComoInicio */
/* Inicio de urlOsrmRuta */
function urlOsrmRuta(modo, origen, destino) {
  const perfil = modo === 'driving' ? 'driving' : 'foot';
  return `https://router.project-osrm.org/route/v1/${perfil}/${origen.lng},${origen.lat};${destino.lng},${destino.lat}?overview=full&geometries=geojson`;
}
/* Fin de urlOsrmRuta */
/* Inicio de formatearDistanciaRuta */
function formatearDistanciaRuta(metros) {
  if (!Number.isFinite(metros) || metros <= 0) return '';
  return metros < 1000 ? `${Math.round(metros)} m` : `${(metros / 1000).toFixed(metros < 10000 ? 1 : 0)} km`;
}
/* Fin de formatearDistanciaRuta */
/* Inicio de formatearDuracionRuta */
function formatearDuracionRuta(segundos) {
  if (!Number.isFinite(segundos) || segundos <= 0) return '';
  const minutos = Math.max(1, Math.round(segundos / 60));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60), resto = minutos % 60;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}
/* Fin de formatearDuracionRuta */
/* Inicio de dibujarRutaEnMapa */
async function dibujarRutaEnMapa(origen, modo) {
  if (!mapRouteTarget) return;
  if (!map) { mostrarErrorRutaEnMapa('El mapa todavía no está listo. Inténtalo en un momento o usa Cómo llegar.', false); return; }
  const destino = { ...mapRouteTarget };
  mostrarEstadoRutaEnMapa('<p>Trazando la ruta por las calles…</p>');
  let datos;
  try {
    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), 15000);
    try {
      const respuesta = await fetch(urlOsrmRuta(modo, origen, destino), { signal: control.signal });
      if (!respuesta.ok) throw new Error('osrm-' + respuesta.status);
      datos = await respuesta.json();
    } finally { clearTimeout(temporizador); }
  } catch (e) {
    mostrarErrorRutaEnMapa('No pudimos trazar la ruta en el mapa. Revisa tu conexión e inténtalo de nuevo, o usa Cómo llegar.', true);
    return;
  }
  const ruta = datos?.routes?.[0];
  const coordenadas = coordenadasRutaValidas(ruta?.geometry?.coordinates);
  if (datos?.code !== 'Ok' || coordenadas.length < 2) {
    mostrarErrorRutaEnMapa('No encontramos una ruta por calles hasta este lugar. Puedes intentarlo desde el centro del mapa o usar Cómo llegar.', true);
    return;
  }
  const distancia = Number(ruta.distance) || 0;
  let duracion = Number(ruta.duration) || 0;
  // A pie el tiempo se estima caminando (~5 km/h), no a velocidad de carro.
  if (modo !== 'driving') duracion = Math.max(duracion, distancia / 1.4);
  rutaEnMapaActual = { geometria: { type: 'LineString', coordinates: coordenadas }, origen, destino, modo, distancia, duracion };
  pintarRutaEnMapa();
  mostrarInfoRutaEnMapa();
  // Al dibujar se cierra el selector y el detalle para ver el mapa.
  closeMapRoutePicker(); closeEventDetail(); cerrarModal();
  if (!isDesktop()) closeSidebar();
  const limites = coordenadas.reduce(
    (b, c) => b.extend(c), new maplibregl.LngLatBounds(coordenadas[0], coordenadas[0]));
  map.fitBounds(limites, {
    padding: { top: 96, bottom: 150, left: (!isDesktop() || !isSidebarOpen()) ? 36 : 436, right: 36 },
    maxZoom: 16, duration: 700
  });
}
/* Fin de dibujarRutaEnMapa */
/* Inicio de pintarRutaEnMapa */
function pintarRutaEnMapa() {
  if (!map || !rutaEnMapaActual) return;
  if (!map.isStyleLoaded?.()) { map.once('styledata', pintarRutaEnMapa); return; }
  const { geometria, origen, destino, modo } = rutaEnMapaActual;
  const coordenadas = coordenadasRutaValidas(geometria?.coordinates);
  if (coordenadas.length < 2) return; // ningún null llega a MapLibre
  const color = modo === 'driving' ? '#2979FF' : '#1D6A5E'; // azul / verde 2DTODAY
  const datos = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coordenadas } };
  try {
    if (map.getSource('ruta-2dtoday')) map.getSource('ruta-2dtoday').setData(datos);
    else map.addSource('ruta-2dtoday', { type: 'geojson', data: datos });
    if (!map.getLayer('ruta-2dtoday-borde')) {
      map.addLayer({ id: 'ruta-2dtoday-borde', type: 'line', source: 'ruta-2dtoday',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 0.95 } });
    }
    if (!map.getLayer('ruta-2dtoday-linea')) {
      map.addLayer({ id: 'ruta-2dtoday-linea', type: 'line', source: 'ruta-2dtoday',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': 5.5 } });
    } else {
      map.setPaintProperty('ruta-2dtoday-linea', 'line-color', color);
    }
  } catch (e) {}
  // Pines inicio/fin de tamaño constante, como el resto de pines.
  mapRouteMarkers.forEach((m) => m.remove()); mapRouteMarkers = [];
  const pinInicio = document.createElement('div');
  pinInicio.className = 'map-route-pin inicio';
  pinInicio.innerHTML = '<span class="ms">my_location</span>';
  pinInicio.title = 'Inicio de la ruta';
  const pinFin = document.createElement('div');
  pinFin.className = 'map-route-pin fin';
  pinFin.innerHTML = '<span class="ms">location_on</span>';
  pinFin.title = destino.title;
  mapRouteMarkers.push(
    crearPinConstante(pinInicio, origen.lng, origen.lat),
    crearPinConstante(pinFin, destino.lng, destino.lat));
}
/* Fin de pintarRutaEnMapa */
/* Inicio de mostrarInfoRutaEnMapa */
function mostrarInfoRutaEnMapa() {
  const panel = document.getElementById('mapRouteInfo');
  if (!panel || !rutaEnMapaActual) return;
  const { destino, modo, distancia, duracion } = rutaEnMapaActual;
  const icono = document.getElementById('mapRouteInfoIcon');
  if (icono) icono.textContent = modo === 'driving' ? 'directions_car' : 'directions_walk';
  const titulo = document.getElementById('mapRouteInfoTitle');
  if (titulo) titulo.textContent = `Ruta a ${destino.title}`;
  const meta = document.getElementById('mapRouteInfoMeta');
  if (meta) meta.textContent = `${modo === 'driving' ? 'En carro' : 'A pie'} · ${formatearDistanciaRuta(distancia)} · ${formatearDuracionRuta(duracion)} aprox.`;
  panel.hidden = false;
}
/* Fin de mostrarInfoRutaEnMapa */
/* Inicio de quitarRutaEnMapa */
function quitarRutaEnMapa() {
  rutaEnMapaActual = null;
  mapRouteMarkers.forEach((m) => m.remove()); mapRouteMarkers = [];
  if (map?.isStyleLoaded?.()) {
    try {
      if (map.getLayer('ruta-2dtoday-linea')) map.removeLayer('ruta-2dtoday-linea');
      if (map.getLayer('ruta-2dtoday-borde')) map.removeLayer('ruta-2dtoday-borde');
      if (map.getSource('ruta-2dtoday')) map.removeSource('ruta-2dtoday');
    } catch (e) {}
  }
  const panel = document.getElementById('mapRouteInfo');
  if (panel) panel.hidden = true;
}
/* Fin de quitarRutaEnMapa */
/* Inicio de shareEvent */
async function shareEvent(id, title) {
  const item = buscarItem(id);
  // Compartir da la URL limpia APP_ROOT + "<ruta>/" en cualquier host.
  // El canonical SEO sigue siendo www.2dtoday.com.mx.
  const url = (item && eventoPageUrl(item)) ||
    new URL(`?openEvent=${encodeURIComponent(id)}`, APP_ROOT).href;
  try {
    if (navigator.share) await navigator.share({ title: title || '2DTODAY', text: title || '', url });
    else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
  } catch (e) { if (e.name !== 'AbortError') toast(url); }
}
/* Fin de shareEvent */

/* ---------- Sidebar, escapaditas, ayuda, overlay (original) ---------- */
const isDesktop = () => window.innerWidth >= 768;
const isSidebarOpen = () => document.getElementById('sidebar')?.classList.contains('open');
const isEscapaditasOpen = () => document.getElementById('sidebarRight')?.classList.contains('open');
/* Inicio de updateOverlay */
function updateOverlay() {
  const abierta = isSidebarOpen();
  // v17: el overlay ya NO se muestra ni captura toques. Antes, con la
  // sidebar abierta en celular, cubría toda la pantalla y la mitad
  // visible del mapa no se podía arrastrar ni acercar. El clic en el
  // mapa sigue cerrando sidebar/modales por los handlers de init().
  document.getElementById('overlay')?.classList.remove('show');
  document.body.classList.toggle('sidebar-open', !!abierta);
  document.body.classList.toggle('sidebar-closed', !abierta);
  document.getElementById('menuBtn')?.setAttribute('aria-expanded', String(!!abierta));
  const icon = document.getElementById('menuIcon'); if (icon) icon.textContent = abierta ? 'close' : 'menu';
  const pestanita = document.getElementById('sidebarHandle');
  if (pestanita) {
    pestanita.setAttribute('aria-expanded', String(!!abierta));
    pestanita.setAttribute('aria-label', abierta ? 'Ocultar panel de eventos' : 'Mostrar panel de eventos');
    const flecha = document.getElementById('sidebarHandleIcon');
    if (flecha) flecha.textContent = abierta ? 'chevron_left' : 'chevron_right';
  }
}
/* Fin de updateOverlay */
/* Inicio de openSidebar */
function openSidebar() { document.getElementById('sidebar')?.classList.add('open'); updateOverlay(); }
/* Fin de openSidebar */
/* Inicio de closeSidebar */
function closeSidebar() { document.getElementById('sidebar')?.classList.remove('open'); updateOverlay(); }
/* Fin de closeSidebar */
/* Inicio de toggleSidebar */
function toggleSidebar() { isSidebarOpen() ? closeSidebar() : openSidebar(); }
/* Fin de toggleSidebar */

/* Inicio de instalarPestanitaSidebar */
function instalarPestanitaSidebar() {
  // Pestañita en el borde derecho de la sidebar, visible abierta y cerrada
  // (va fuera de la sidebar porque cerrada tiene visibility:hidden).
  // Toque: retrae/saca. Arrastre horizontal: la sidebar sigue el dedo y
  // al soltar se queda abierta o cerrada según pase de la mitad. Solo la
  // pestañita captura el gesto (touch-action:none en CSS), así que el
  // scroll de la lista y el mapa no se rompen. Menú, X y clic fuera igual.
  const handle = document.getElementById('sidebarHandle');
  const sidebar = document.getElementById('sidebar');
  if (!handle || !sidebar) return;
  let arrastre = null;
  let suprimirClicHasta = 0;
  handle.addEventListener('click', (e) => {
    // El toque ya alternó en pointerup; este clic es el mismo gesto.
    if (Date.now() < suprimirClicHasta) { e.preventDefault(); e.stopPropagation(); return; }
    toggleSidebar(); // teclado (Enter/Espacio) llega por aquí
  });
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const ancho = sidebar.getBoundingClientRect().width || Math.min(400, window.innerWidth * 0.92);
    arrastre = { id: e.pointerId, inicioX: e.clientX, ancho, abierta: isSidebarOpen(), movio: false, x: null };
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
  });
  handle.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const dx = e.clientX - arrastre.inicioX;
    if (!arrastre.movio && Math.abs(dx) < 6) return;
    arrastre.movio = true;
    const base = arrastre.abierta ? 0 : -arrastre.ancho;
    const x = Math.max(-arrastre.ancho, Math.min(0, base + dx));
    arrastre.x = x;
    document.body.classList.add('sidebar-dragging');
    document.documentElement.style.setProperty('--sidebar-drag-x', `${x}px`);
    document.documentElement.style.setProperty('--sidebar-handle-x', `${arrastre.ancho + x}px`);
    e.preventDefault();
  });
  /* Inicio de terminarArrastrePestanita */
  const terminarArrastrePestanita = (e, cancelado = false) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const { movio, x, ancho } = arrastre;
    arrastre = null;
    document.body.classList.remove('sidebar-dragging');
    document.documentElement.style.removeProperty('--sidebar-drag-x');
    document.documentElement.style.removeProperty('--sidebar-handle-x');
    suprimirClicHasta = Date.now() + 350;
    if (cancelado) return;
    if (!movio) toggleSidebar();
    else if (x > -ancho / 2) openSidebar();
    else closeSidebar();
  };
  /* Fin de terminarArrastrePestanita */
  handle.addEventListener('pointerup', (e) => terminarArrastrePestanita(e));
  handle.addEventListener('pointercancel', (e) => terminarArrastrePestanita(e, true));
}
/* Fin de instalarPestanitaSidebar */
/* Inicio de renderEscapaditasPanel */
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
  if (!lista.length) {
    box.innerHTML = `<div style="padding:16px"><div class="escapadas-empty"><span class="ms">luggage</span><b>Por el momento no tenemos escapadas disponibles</b></div></div>`;
    return;
  }
  box.innerHTML = `<div style="padding:16px">
    <p style="color:var(--text-2);line-height:1.5">Escapadas para venir${origen ? ' desde <b>'+esc(origen)+'</b>' : ''} a <b>${esc(destino)}</b>.</p>
    <div id="escapaditasList" style="display:flex;flex-direction:column;gap:10px"></div></div>`;
  const list = box.querySelector('#escapaditasList');
  for (const item of lista) {
    const card = tarjeta({...item, category:item.category||'events', summary:item.summary||item.description||''});
    card.insertAdjacentHTML('beforeend', `<div class="escapada-price">${item.price ? esc(item.price) : 'Precio sin publicar'}</div>`);
    list.appendChild(card);
  }
}
/* Fin de renderEscapaditasPanel */
/* Inicio de openEscapaditas */
function openEscapaditas() {
  closeAllPanels('escapaditas');
  document.getElementById('sidebarRight')?.classList.add('open');
  document.body.classList.remove('escapaditas-closed');
  renderEscapaditasPanel(); updateOverlay();
}
/* Fin de openEscapaditas */
/* Inicio de closeEscapaditas */
function closeEscapaditas() {
  document.getElementById('sidebarRight')?.classList.remove('open');
  document.body.classList.add('escapaditas-closed'); updateOverlay();
}
/* Fin de closeEscapaditas */
/* Inicio de toggleEscapaditas */
function toggleEscapaditas() {
  if (isEscapaditasOpen()) closeEscapaditas();
  else openEscapaditas();
  updateOverlay();
}
/* Fin de toggleEscapaditas */
/* Inicio de updateEscapaditasLocation */
function updateEscapaditasLocation() {
  if (!navigator.geolocation) return toast('Tu dispositivo no tiene geolocalización');
  navigator.geolocation.getCurrentPosition((p) => {
    if (map) map.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 10 });
    const label = document.getElementById('escapaditasDateLabel');
    if (label) label.textContent = 'Escapadas desde tu ubicación · 3 h / 250 km';
    renderEscapaditasPanel(); toast('Ubicación actualizada para Escapaditas');
  }, () => toast('No se pudo obtener tu ubicación'));
}
/* Fin de updateEscapaditasLocation */
/* Inicio de toggleHelpPanel */
function toggleHelpPanel() {
  const panel = document.getElementById('helpPanel');
  if (!panel) return;
  const abrir = !panel.classList.contains('open');
  if (abrir) closeAllPanels('help');
  panel.classList.toggle('open', abrir);
}
/* Fin de toggleHelpPanel */
/* Inicio de handleOverlayClick */
function handleOverlayClick() { closeAllPanels(); closeSidebar(); }
/* Fin de handleOverlayClick */

/* ---------- Categorías: píldoras v2 + botón/submenú original ---------- */
/* Inicio de renderListaConDebounce */
// Filtros rápidos seguidos: un solo repintado al final.
function renderListaConDebounce() {
  clearTimeout(temporizadorFiltro);
  temporizadorFiltro = setTimeout(renderLista, 120);
}
/* Fin de renderListaConDebounce */
/* Inicio de setCategory */
function setCategory(key) {
  filtroCat = key; showingOnlyFavorites = false;
  document.getElementById('favViewBtn')?.classList.remove('active');
  renderCategorias(); renderMainCategories(); renderListaConDebounce(); closeSubmenu();
}
/* Fin de setCategory */
/* Inicio de renderCategorias */
function renderCategorias() {
  // Ya NO hay fila de píldoras en events-scroll (Alan: ahí solo eventos y
  // publicidad). Las categorías se eligen con el botón flotante y su
  // submenú; aquí solo se sincroniza el icono activo y, si el submenú
  // está abierto, sus opciones.
  renderMainCategories();
  if (document.getElementById('submenu')?.classList.contains('open')) {
    renderSubmenuOptions(document.getElementById('submenuSearchInput')?.value || '');
  }
}
/* Fin de renderCategorias */
/* Inicio de renderMainCategories */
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
/* Fin de renderMainCategories */
/* Inicio de openSubmenu */
function openSubmenu(type) {
  closeAllPanels('submenu');
  const submenu = document.getElementById('submenu');
  document.getElementById('submenuSearchBox').style.display = type === 'category' ? 'flex' : 'none';
  if (type === 'category') document.getElementById('submenuSearchInput').value = '';
  renderSubmenuOptions('');
  submenu.classList.add('open');
}
/* Fin de openSubmenu */
/* Inicio de closeSubmenu */
function closeSubmenu() { document.getElementById('submenu')?.classList.remove('open'); }
/* Fin de closeSubmenu */
/* Inicio de renderSubmenuOptions */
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
/* Fin de renderSubmenuOptions */
/* Inicio de filterSubmenuOptions */
function filterSubmenuOptions() {
  clearTimeout(temporizadorFiltro);
  temporizadorFiltro = setTimeout(() => renderSubmenuOptions(document.getElementById('submenuSearchInput').value), 120);
}
/* Fin de filterSubmenuOptions */

/* ---------- Idioma, ciudad, publicidad, búsqueda, GPS (original) ---------- */
const LANGUAGES = [
  { id:'auto', label:'AUTO · Automático' }, { id:'es', label:'ES · Español' },
  { id:'en', label:'EN · English' }, { id:'fr', label:'FR · Français' },
  { id:'pt', label:'PT · Português' }, { id:'de', label:'DE · Deutsch' }
];
/* Inicio de toggleLanguageModal */
function toggleLanguageModal() {
  closeAllPanels('language');
  const list = document.getElementById('languageList');
  list.innerHTML = LANGUAGES.map(l => `
    <div class="ads-plan" style="cursor:pointer" onclick="selectLanguage('${l.id}')">
      <div class="ads-plan-icon"><span class="ms fill">language</span></div>
      <div class="ads-plan-info"><h4>${l.label}</h4><p>${l.id === 'auto' ? 'Idioma de tu navegador' : 'Interfaz en este idioma'}</p></div>
    </div>`).join('');
  document.getElementById('languageModal')?.classList.add('open');
}
/* Fin de toggleLanguageModal */
/* Inicio de closeLanguageModal */
function closeLanguageModal() { document.getElementById('languageModal')?.classList.remove('open'); }
/* Fin de closeLanguageModal */
/* Inicio de selectLanguage */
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
/* Fin de selectLanguage */
/* Inicio de openCitySelector */
// Solo ciudades enabled de ciudades.json; agregar ciudad = editar JSON.
function openCitySelector() {
  closeAllPanels('city');
  const list = document.getElementById('cityList');
  list.innerHTML = ciudades.map(city => `
    <div class="ads-plan" style="cursor:pointer" onclick="selectCity('${esc(city.id)}')">
      <div class="ads-plan-icon"><span class="ms fill">location_city</span></div>
      <div class="ads-plan-info"><h4>${esc(city.nombre)}</h4><p>${esc([city.estado, city.pais].filter(Boolean).join(', '))}${ciudadFiltroActiva && currentCity?.id === city.id ? ' · seleccionada' : ''}</p></div>
    </div>`).join('') + (ciudadFiltroActiva ? `
    <div class="ads-plan" style="cursor:pointer" onclick="selectCity('')">
      <div class="ads-plan-icon"><span class="ms fill">public</span></div>
      <div class="ads-plan-info"><h4>Ver todas</h4><p>Quitar el filtro por ciudad</p></div>
    </div>` : '');
  document.getElementById('cityModal')?.classList.add('open');
}
/* Fin de openCitySelector */
/* Inicio de closeCityModal */
function closeCityModal() { document.getElementById('cityModal')?.classList.remove('open'); }
/* Fin de closeCityModal */
/* Inicio de selectCity */
function selectCity(id) {
  if (!id) { ciudadFiltroActiva = false; closeCityModal(); renderLista(); return; }
  const city = ciudades.find(c => String(c.id) === String(id));
  if (!city) return;
  currentCity = city; ciudadFiltroActiva = true;
  document.getElementById('cityLabel').textContent = city.nombre;
  const centro = Array.isArray(city.centro) ? city.centro : null;
  if (map && centro && Number.isFinite(Number(centro[0])) && Number.isFinite(Number(centro[1]))) {
    map.flyTo({ center: [Number(centro[0]), Number(centro[1])], zoom: Number(city.zoom) || 12 });
  }
  closeCityModal(); renderLista();
}
/* Fin de selectCity */
/* Inicio de openAdsModal */
function openAdsModal() { closeAllPanels('ads'); document.getElementById('adsModal')?.classList.add('open'); }
/* Fin de openAdsModal */
/* Inicio de closeAdsModal */
function closeAdsModal() { document.getElementById('adsModal')?.classList.remove('open'); }
/* Fin de closeAdsModal */
/* Inicio de onSearchInput */
// Debounce: no repintar en cada tecla.
function onSearchInput() {
  clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => {
    textoBusca = document.getElementById('searchInput')?.value || '';
    renderLista();
    renderResultadosBusqueda();
  }, 180);
}
/* Fin de onSearchInput */
/* Inicio de resultadosBusqueda */
// Busca en todo (eventos, lugares, bazares, carreras, rutas,
// publicidad), aunque su categoría no sea la activa.
function resultadosBusqueda() {
  const q = normalizarTexto(textoBusca);
  if (q.length < 2) return [];
  const todo = [
    ...eventos, ...lugares.map(l => ({ ...l, _esLugar: true })),
    ...bazares.map(b => ({ ...b, _esBazar: true, category: 'bazar' })),
    ...carreras.map(c => ({ ...c, _esCarrera: true })),
    ...rutasComida.map(r => ({ ...r, _esRutaComida: true, category: 'rutas_comida' })),
    ...publicidad.map(a => ({ ...a, _esPublicidad: true })),
  ];
  return todo.filter(i => coincideBusqueda(i, q))
    .sort((a, b) => normalizarTexto(a.name).indexOf(q) - normalizarTexto(b.name).indexOf(q))
    .slice(0, 8);
}
/* Fin de resultadosBusqueda */
/* Inicio de renderResultadosBusqueda */
function renderResultadosBusqueda() {
  const box = document.getElementById('searchResults');
  const input = document.getElementById('searchInput');
  if (!box) return;
  const resultados = resultadosBusqueda();
  box.hidden = !resultados.length;
  input?.setAttribute('aria-expanded', String(!!resultados.length));
  box.innerHTML = resultados.map((item, i) => {
    const cat = catOf(item.category);
    return `<button type="button" class="search-result" role="option" data-resultado="${i}">
      <span class="ms" style="color:${cat.color};background:${cat.bg}">${cat.icon}</span>
      <span class="search-result-text"><b>${esc(item.name || item.title || '')}</b>
      <small>${esc(cat.label)}${item.venue_name ? ' · ' + esc(item.venue_name) : ''}${item.venue_city ? ' · ' + esc(item.venue_city) : ''}</small></span>
    </button>`;
  }).join('');
  box.querySelectorAll('[data-resultado]').forEach(b => b.addEventListener('click', () => {
    seleccionarResultadoBusqueda(resultados[Number(b.dataset.resultado)]);
  }));
}
/* Fin de renderResultadosBusqueda */
/* Inicio de cerrarResultadosBusqueda */
function cerrarResultadosBusqueda() {
  const box = document.getElementById('searchResults');
  if (box) box.hidden = true;
  document.getElementById('searchInput')?.setAttribute('aria-expanded', 'false');
}
/* Fin de cerrarResultadosBusqueda */
/* Inicio de seleccionarResultadoBusqueda */
// Vuela al pin, lo resalta con pulso (pin propio, visible aunque su
// categoría no sea la activa) y abre su detalle.
function seleccionarResultadoBusqueda(item) {
  if (!item) return;
  cerrarResultadosBusqueda();
  const coords = coordsDe(item);
  if (coords && map) {
    pinSeleccionado?.remove();
    const cat = catOf(item.category);
    const el = document.createElement('div');
    el.className = 'pin pin-seleccionado';
    el.style.background = item.color || cat.color; el.style.color = el.style.background;
    el.innerHTML = `<span class="ms">${cat.icon}</span><span class="pin-pulse"></span>`;
    el.addEventListener('click', () => openEventDetail(item));
    pinSeleccionado = crearPinConstante(el, coords.lng, coords.lat);
    map.flyTo({ center: [coords.lng, coords.lat], zoom: Math.max(map.getZoom?.() || 14, 14) });
  } else if (!coords) {
    toast('Este resultado no tiene coordenadas publicadas');
  }
  openEventDetail(item);
}
/* Fin de seleccionarResultadoBusqueda */
/* Inicio de searchNearMe */
// Radio de 5 km: círculo en el mapa, orden por distancia, distancia
// en tarjeta/detalle y barra para quitar el radio.
async function searchNearMe() {
  let pos;
  try { pos = await obtenerUbicacionUsuario(); }
  catch (e) { toast('No se pudo obtener tu ubicación. Revisa el permiso de ubicación.'); return; }
  cercaDeMi = { lat: pos.lat, lng: pos.lng, radioKm: 5 };
  firmaPines = '';
  if (map) map.flyTo({ center: [pos.lng, pos.lat], zoom: 13 });
  renderLista();
  const total = visibles().length;
  toast(total
    ? `${total} resultado(s) en un radio de 5 km, ordenados por distancia`
    : 'No hay nada en un radio de 5 km de tu ubicación');
}
/* Fin de searchNearMe */
/* Inicio de quitarCercaDeMi */
function quitarCercaDeMi() {
  cercaDeMi = null;
  firmaPines = '';
  pintarCirculoCercaDeMi();
  renderLista();
}
/* Fin de quitarCercaDeMi */
/* Inicio de actualizarBarraCercaDeMi */
function actualizarBarraCercaDeMi(totalMapa) {
  const bar = document.getElementById('nearMeBar');
  if (!bar) return;
  bar.hidden = !cercaDeMi;
  const texto = document.getElementById('nearMeText');
  if (texto && cercaDeMi) {
    texto.textContent = totalMapa
      ? `Cerca de ti · ${totalMapa} en 5 km, por distancia`
      : 'Nada en un radio de 5 km de tu ubicación';
  }
}
/* Fin de actualizarBarraCercaDeMi */
/* Inicio de circuloGeoJson */
function circuloGeoJson(centro, radioKm, puntos = 64) {
  const coords = [];
  for (let i = 0; i <= puntos; i++) {
    const angulo = (i / puntos) * 2 * Math.PI;
    const dLat = (radioKm / 111.32) * Math.cos(angulo);
    const dLng = (radioKm / (111.32 * Math.cos(centro.lat * Math.PI / 180))) * Math.sin(angulo);
    coords.push([centro.lng + dLng, centro.lat + dLat]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } };
}
/* Fin de circuloGeoJson */
/* Inicio de pintarCirculoCercaDeMi */
function pintarCirculoCercaDeMi() {
  if (!map || (typeof map.isStyleLoaded === 'function' && !map.isStyleLoaded())) return;
  const datos = cercaDeMi ? circuloGeoJson(cercaDeMi, cercaDeMi.radioKm)
    : { type: 'FeatureCollection', features: [] };
  try {
    if (map.getSource('cerca-de-mi')) map.getSource('cerca-de-mi').setData(datos);
    else map.addSource('cerca-de-mi', { type: 'geojson', data: datos });
    if (!map.getLayer('cerca-de-mi-relleno')) {
      map.addLayer({ id: 'cerca-de-mi-relleno', type: 'fill', source: 'cerca-de-mi',
        paint: { 'fill-color': '#2979FF', 'fill-opacity': 0.12 } });
    }
    if (!map.getLayer('cerca-de-mi-borde')) {
      map.addLayer({ id: 'cerca-de-mi-borde', type: 'line', source: 'cerca-de-mi',
        paint: { 'line-color': '#2979FF', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
    }
  } catch (e) { /* el círculo no tumba el mapa */ }
}
/* Fin de pintarCirculoCercaDeMi */

/* ---------- Tema, modal genérico v2, publicidad v2, cuenta ---------- */
/* Inicio de toggleTheme */
function toggleTheme() {
  temaOscuro = !temaOscuro;
  document.documentElement.dataset.theme = temaOscuro ? "dark" : "light";
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = temaOscuro ? 'light_mode' : 'dark_mode';
  if (map && baseStyle) {
    map.setStyle(temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle));
    map.once("styledata", () => { firmaPines = ''; renderLista(); pintarRutaEnMapa(); });
  }
}
/* Fin de toggleTheme */
/* Inicio de mostrarModal */
function mostrarModal(html) {
  closeAllPanels('modal');
  const back = document.getElementById("modal-backdrop");
  back.querySelector(".modal").innerHTML = `<button class="icon-btn modal-close" id="modal-close" aria-label="Cerrar"><span class="ms">close</span></button>` + html;
  back.classList.add("open");
  document.getElementById("modal-close").addEventListener("click", cerrarModal);
}
/* Fin de mostrarModal */
/* Inicio de cerrarModal */
function cerrarModal() { document.getElementById("modal-backdrop")?.classList.remove("open"); }
/* Fin de cerrarModal */
/* Inicio de abrirModalPublicidad */
function abrirModalPublicidad(ad) {
  const coordsAdModal = coordsDe(ad); const conCoordenadas = !!coordsAdModal;
  mostrarModal(`<div class="modal-body">
    <span class="badge sponsored">Patrocinado</span>
    <h2>${esc(ad.name)}</h2><p>${esc(ad.summary || "")}</p>
    <p><b>Contacto:</b> ${esc(ad.contact || "contacto@2dtoday.com.mx")}</p>
    ${conCoordenadas ? `<div class="event-detail-actions-row">
      <button class="event-detail-action-btn route-btn" data-ad-route><span class="ms">directions</span> Cómo llegar</button>
      <button class="event-detail-action-btn map-route-btn" data-ad-map-route><span class="ms">route</span> Ruta</button>
      <button class="event-detail-action-btn share-btn" data-ad-share><span class="ms">share</span> Compartir</button>
    </div>` : ''}
    <div class="modal-actions">
      ${eventoPageUrl(ad) ? `<a class="btn primary" href="${esc(eventoPageUrl(ad))}"><span class="ms">open_in_new</span>Más Detalles</a>` : ''}
      <button class="btn gold" id="btn-anunciate"><span class="ms">campaign</span>Quiero anunciarme</button>
      <button class="btn" id="btn-cerrar-modal">Cerrar</button>
    </div></div>`);
  document.querySelector('[data-ad-route]')?.addEventListener('click', (e) => { e.stopPropagation(); if (coordsAdModal) openRoute(coordsAdModal.lat, coordsAdModal.lng, ad.name); });
  document.querySelector('[data-ad-map-route]')?.addEventListener('click', (e) => { e.stopPropagation(); if (coordsAdModal) openMapRoutePicker(coordsAdModal.lat, coordsAdModal.lng, ad.name); });
  document.querySelector('[data-ad-share]')?.addEventListener('click', (e) => { e.stopPropagation(); shareEvent(ad.id, ad.name); });
  document.getElementById("btn-anunciate").addEventListener("click", openAdsModal);
  document.getElementById("btn-cerrar-modal").addEventListener("click", cerrarModal);
}
/* Fin de abrirModalPublicidad */

/* ---------- Aviso de cookies ---------- */
const COOKIE_CONSENT_KEY = '2dtoday_cookie_consent_v1';
/* Inicio de initCookieBanner */
function initCookieBanner() {
  let eleccion = null;
  try { eleccion = localStorage.getItem(COOKIE_CONSENT_KEY); } catch (e) {}
  const banner = document.getElementById('cookieBanner');
  if (banner) banner.hidden = !!eleccion; // si ya eligió, no reaparece
}
/* Fin de initCookieBanner */
/* Inicio de elegirCookies */
function elegirCookies(eleccion) {
  try { localStorage.setItem(COOKIE_CONSENT_KEY, eleccion); } catch (e) {}
  const banner = document.getElementById('cookieBanner');
  if (banner) banner.hidden = true;
}
/* Fin de elegirCookies */

/* ---------- PWA instalar (original) ---------- */
/* Inicio de installPWA */
function installPWA() {
  if (deferredInstallPrompt) { deferredInstallPrompt.prompt(); deferredInstallPrompt = null; }
  else toast('Instala desde el menú del navegador: Instalar app / Añadir a pantalla de inicio');
  dismissInstallBanner();
}
/* Fin de installPWA */
/* Inicio de dismissInstallBanner */
function dismissInstallBanner() { document.getElementById('installBanner')?.classList.remove('show'); }
/* Fin de dismissInstallBanner */

/* ---------- Mapa v2 MapLibre (sin quitar) ---------- */
/* Inicio de iniciarMapa */
async function iniciarMapa() {
  baseStyle = await fetchLibertyStyle();
  map = new maplibregl.Map({
    container: "map",
    style: temaOscuro ? to2dtodayDarkStyle(baseStyle) : to2dtodayStyle(baseStyle),
    center: [-103.3475, 20.6767], zoom: 12, minZoom: 4, maxZoom: 19,
    // v17: sin maxBounds que encierre el mapa y con todos los gestos
    // activos, para mover/alejar/acercar a cualquier parte de Jalisco
    // en celular y computadora.
    dragPan: true, scrollZoom: true, touchZoomRotate: true,
    doubleClickZoom: true, keyboard: true, boxZoom: true,
    cooperativeGestures: false, attributionControl: true,
  });
  map.dragPan?.enable(); map.scrollZoom?.enable();
  map.touchZoomRotate?.enable(); map.doubleClickZoom?.enable();
  map.keyboard?.enable(); map.boxZoom?.enable();
  map.addControl(new maplibregl.NavigationControl(), "bottom-right");
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "bottom-right");
  map.on("load", () => renderLista());
  setInterval(() => {
    if (!map) return;
    if (!showingOnlyFavorites && (filtroCat === 'all' || filtroCat === 'carreras')) pintarCarreras(map, carreras);
    else ocultarCarreras(map, carreras);
  }, 60000);
}
/* Fin de iniciarMapa */
/* Inicio de greetingByHour */
function greetingByHour() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}
/* Fin de greetingByHour */

/* Inicio de init */
async function init() {
  loadFavorites();
  initCookieBanner();
  setFestiveLang(currentLang);
  applyFestiveTheme(detectFestiveTheme());
  const greet = document.getElementById('splashGreeting');
  // El tema festivo manda en el saludo; si es default, saludo por hora original.
  if (greet && document.documentElement.dataset.festive === 'default') greet.textContent = greetingByHour();
  await cargarDatos();
  instalarAutoActualizacion();
  renderSlotMapa();
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-field')) cerrarResultadosBusqueda();
  });
  renderCategorias(); renderMainCategories(); renderCalendar(); syncChips();
  document.querySelectorAll("[data-fecha]").forEach((b) => b.addEventListener("click", () => setDateFilter(b.dataset.fecha)));
  document.getElementById('escapaditasLocationInput')?.addEventListener('input', renderEscapaditasPanel);
  document.getElementById('escapadasDestination')?.addEventListener('change', renderEscapaditasPanel);
  document.getElementById('escapadasOrigin')?.addEventListener('change', renderEscapaditasPanel);
  const viewMenu = document.getElementById('viewMenu');
  /* Inicio de cerrarViewMenu */
  const cerrarViewMenu = () => { viewMenu?.classList.remove('open'); document.getElementById('btn-view-menu')?.setAttribute('aria-expanded','false'); }
  /* Fin de cerrarViewMenu */;
  document.getElementById('btn-view-menu')?.addEventListener('click', (e) => {
    e.stopPropagation(); if (!viewMenu.classList.contains('open')) closeAllPanels('view'); const abierto = viewMenu.classList.toggle('open');
    document.getElementById('btn-view-menu').setAttribute('aria-expanded', String(abierto));
  });
  /* Inicio de elegirVista */
  const elegirVista = (jalisco) => {
    map?.flyTo(jalisco ? { center: [-103.5, 20.9], zoom: 7.5 } : { center: [-103.3475, 20.6767], zoom: 12 });
    document.getElementById('btn-jalisco').classList.toggle('active', jalisco);
    document.getElementById('btn-gdl').classList.toggle('active', !jalisco);
    document.getElementById('viewMenuLabel').textContent = jalisco ? 'Ver Jalisco' : 'Ver Guadalajara';
    cerrarViewMenu();
  }
  /* Fin de elegirVista */;
  document.getElementById("btn-jalisco")?.addEventListener("click", () => elegirVista(true));
  document.getElementById("btn-gdl")?.addEventListener("click", () => elegirVista(false));
  document.addEventListener('click', (e) => { if (viewMenu?.classList.contains('open') && !viewMenu.contains(e.target)) cerrarViewMenu(); });
  // Header sin campanita/prueba push (Alan, 16 dic): las funciones push
  // siguen en js/push-client.js y se activan al guardar favorito o con
  // "Avísame" en el detalle. Cuenta enlaza desde el header y el footer.
  instalarPestanitaSidebar();
  document.getElementById("modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") cerrarModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const habiaPanel = document.querySelector('#submenu.open,#helpPanel.open,#eventDetailModal.open,#routePickerModal.open,#mapRouteModal.open,#adsModal.open,#cityModal.open,#languageModal.open,#modal-backdrop.open,#sidebarRight.open,#actividadPanel.open') || calendarOpen;
    cerrarModal(); closeEventDetail(); closeRoutePicker(); closeMapRoutePicker(); closeAdsModal(); closeCityModal();
    closeLanguageModal(); if (calendarOpen) cancelDateFilterPanel(); closeSubmenu();
    document.getElementById('helpPanel')?.classList.remove('open');
    document.getElementById('actividadPanel')?.classList.remove('open');
    document.getElementById('actividadBtn')?.setAttribute('aria-expanded', 'false');
    cerrarResultadosBusqueda();
    document.getElementById('viewMenu')?.classList.remove('open');
    if (!habiaPanel) { closeEscapaditas(); closeSidebar(); }
  });
  // Clic fuera / en el mapa: cierra TODOS los modales/paneles (captura,
  // corre aunque el destino haga stopPropagation). Calendario exceptuado.
  instalarCierreModales();
  document.addEventListener('click', (e) => {
    // Sidebar en móvil: clic fuera la cierra, salvo dentro de un modal/
    // panel abierto (ese clic cierra el modal, no la sidebar de detrás).
    const enModal = e.target.closest('#eventDetailModal,#routePickerModal,#mapRouteModal,#adsModal,#cityModal,#languageModal,#modal-backdrop,#helpPanel,#submenu,#sidebarRight,#viewMenu,#mapRouteInfo,#actividadPanel,#nearMeBar,#mapaAdsStack');
    if (!isDesktop() && isSidebarOpen() && !enModal && !e.target.closest('#sidebar') && !e.target.closest('#sidebarHandle') && !e.target.closest('#menuBtn') && !e.target.closest('.header') && !e.target.closest('#dateFilterPanel') && !e.target.closest('.main-categories') && !e.target.closest('#helpFab')) closeSidebar();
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
  map?.on('click', (e) => {
    // Tocar cualquier parte del mapa cierra los modales/paneles (no el
    // calendario). Si el toque fue sobre un pin, ese pin abre su detalle:
    // no cerrar lo que acaba de abrir.
    const destino = e.originalEvent?.target;
    if (destino instanceof Element && destino.closest('.pin,.food-stop-pin,.maplibregl-marker')) return;
    cerrarTodosLosModales();
    if (!isDesktop() && isSidebarOpen()) closeSidebar();
  });
  renderLista();
  if (openId) setTimeout(() => openEventDetailById(openId), 800);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register(new URL("sw.js", APP_ROOT).href).catch(() => {});
  setTimeout(() => {
    const s = document.getElementById("splash");
    s?.classList.add("hide"); setTimeout(() => { if (s) s.style.display = 'none'; }, 600);
  }, 1100);
}
/* Fin de init */

/* Funciones globales que usa el HTML original (onclick) */
Object.assign(window, {
  toggleEscapaditas, toggleHelpPanel, toggleDateFilterPanel, toggleFavoritesView,
  toggleSidebar, toggleTheme, openCitySelector, toggleLanguageModal, searchNearMe,
  openAdsModal, changeCalendarMonth, setDateFilter, closeDateFilterPanel,
  closeSidebar, closeEscapaditas, closeAdsModal, closeCityModal, closeLanguageModal,
  selectCity, selectLanguage, closeSubmenu, openSubmenu, filterSubmenuOptions,
  onSearchInput, onCalendarDayClick, clearDateFilter, closeEventDetail,
  openEventDetailById, openRoute, closeRoutePicker, executeRoute, shareEvent,
  openMapRoutePicker, closeMapRoutePicker, elegirModoRutaEnMapa, quitarRutaEnMapa,
  usarCentroMapaComoInicio, abrirComoLlegarDesdeRuta,
  toggleFavoriteById, handleOverlayClick, installPWA, dismissInstallBanner, elegirCookies,
  updateEscapaditasLocation, showToast, cancelDateFilterPanel, renderEscapaditasPanel, closeAllPanels,
  cerrarTodosLosModales, hayPanelAbierto, eventoPageUrl, eventoCanonicalUrl,
  toggleActividadPanel, quitarCercaDeMi, seleccionarResultadoBusqueda
});

init();
