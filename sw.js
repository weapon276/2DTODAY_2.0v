// sw.js — Service Worker de 2DTODAY (v30).
//
// Estrategias de caché:
//  - JSON de datos (eventos, lugares, carreras, bazares, publicidad,
//    escapadas, rutas-de-comida, ciudades, espacios-publicitarios y
//    cualquier otro .json de datos del mismo origen): NETWORK-FIRST con
//    revalidación ETag. Actualizar un JSON en el servidor se refleja en
//    la siguiente carga/recarga de datos SIN cerrar ni reabrir la PWA.
//    La copia en caché solo es respaldo si no hay red (o hay error 5xx).
//  - Shell de la app (HTML/CSS/JS/fuentes/manifest): precache en install
//    con rutas RELATIVAS (funciona en raíz, Laragon y subruta de GitHub
//    Pages) y stale-while-revalidate en runtime.
//  - Imágenes propias: cache-first con respaldo a red.
//  - Navegación HTML: network-first, fallback a la página cacheada y,
//    en última instancia, a index.html (la app abre sin conexión).
//  - SOLO se cachean respuestas completas con status 200. Nunca Range,
//    video, audio ni 206 (corrección de la v18, intacta): todo
//    cache.put va dentro de try/catch.
//  - NO se cachean tiles de OpenFreeMap, APIs ni dominios externos.
//
// Push (sin cambios de comportamiento):
//  - 'push' muestra la notificación (title/body/icon/badge/tag/data.url).
//  - 'notificationclick' abre o enfoca la app y abre el evento con
//    ?openEvent=<id>; si ya hay una pestaña abierta, le manda un
//    postMessage { type: 'OPEN_EVENT', eventId } en vez de recargar.

/* Inicio de constantes del Service Worker */
const CACHE_VERSION = "v30";
const CACHE_NAME = `2dtoday-${CACHE_VERSION}`;

// Shell de la app: lo mínimo para abrir 2DTODAY sin conexión.
// Rutas relativas a la ubicación de sw.js: nunca absolutas desde la raíz,
// para que el precache funcione igual en www.2dtoday.com.mx, en Laragon
// (https://localhost/2d2.0/) y en GitHub Pages (weapon276.github.io/cintia/).
// Los JSON de datos NO se precachean: se piden siempre a red (network-first)
// y su copia de respaldo se guarda al primer uso real.
const SHELL = [
  "./",
  "index.html",
  "manifest.json",
  "styles/styles.css",
  "styles/perfectday.css",
  "styles/asistente.css", // v26: asistente compartido mapa + Perfect Day
  "styles/gastronomia.css",
  "js/app.js",
  "js/festivos.js",
  "js/audiencia.js",
  "js/categorias.js",
  "js/carreras.js",
  "js/map-style.js",
  "js/push-client.js",
  "js/perfectday.js",
  "js/gastronomia.js",
  "js/asistente.js", // v24: asistente de ayuda sin IA
  "js/amenidades.js", // v25: qué tiene cada lugar
  "js/tours.js", // v27: tours gratis/pagados de tour.json
  "js/escalabilidad.js", // v28: índices/clusters/paginación
  "js/actualizacion.js", // v28: modal de nueva versión
  "js/itinerario.js", // v30: motor de itinerarios Perfect Day/Escapaditas/GoyGo
  "js/detalle.js", // v20: plantilla única de ficha, sin carpetas por evento
  "logo.png",
  "icon-192.png",
  "icon-512.png",
  "perfectday/index.html",
  "evento/index.html", // v20: única plantilla evento/?id=<id>
  "gastronomia/index.html",
];

// JSON de datos conocidos. La regla general de esJsonDeDatos() cubre
// además cualquier otro .json de datos que se añada en el futuro.
const JSON_DATOS = new Set([
  "eventos.json",
  "lugares.json",
  "carreras.json",
  "bazares.json",
  "publicidad.json",
  "escapadas.json",
  "tour.json", // v28: tours de Escapaditas, network-first igual que los demás
  "rutas-de-comida.json",
  "ciudades.json",
  "espacios-publicitarios.json",
]);

// .json que NO son datos de la app: forman parte del shell o de la
// configuración y siguen stale-while-revalidate, no network-first.
const JSON_NO_DATOS = new Set([
  "manifest.json",
  "package.json",
  "package-lock.json",
  "vercel.json",
  "wrangler.json",
]);
/* Fin de constantes del Service Worker */

/* Inicio de esNoCacheable */
// Orígenes/rutas que NUNCA se cachean (tiles y APIs externas).
function esNoCacheable(url) {
  return (
    url.pathname.includes("/api/") || // APIs propias (Ticketmaster, push...)
    url.origin !== self.location.origin // tiles OpenFreeMap, CDNs, imágenes externas
  );
}
/* Fin de esNoCacheable */

/* Inicio de esJsonDeDatos */
// True para los JSON de datos del mismo origen: los conocidos y, en
// general, cualquier .json que no sea manifest/configuración.
function esJsonDeDatos(url) {
  const nombre = url.pathname.split("/").pop().toLowerCase();
  if (JSON_NO_DATOS.has(nombre)) return false;
  return JSON_DATOS.has(nombre) || nombre.endsWith(".json");
}
/* Fin de esJsonDeDatos */

/* Inicio de esPeticionParcialOStreaming */
// Nunca se cachean respuestas parciales (206) ni video/audio: el
// navegador los pide por rangos (header Range) y Cache.put rechaza
// el 206 con "Partial response is unsupported".
function esPeticionParcialOStreaming(req, url) {
  if (req.headers && typeof req.headers.has === "function" && req.headers.has("range")) return true;
  if (req.destination === "video" || req.destination === "audio") return true;
  return /\.(?:mp4|m4v|webm|mov|mp3|m4a|wav|ogg|oga|opus)$/i.test(url.pathname);
}
/* Fin de esPeticionParcialOStreaming */

/* Inicio de guardarEnCache */
// Solo respuestas completas 200. resp.ok NO basta: incluye 206.
// Todo put va en try/catch para que jamás quede un Uncaught en consola.
async function guardarEnCache(cache, req, resp) {
  if (!cache || !resp || resp.status !== 200) return false;
  try {
    await cache.put(req, resp.clone());
    return true;
  } catch (e) {
    console.warn("[sw] no se pudo guardar en caché", req && req.url, e && e.message);
    return false;
  }
}
/* Fin de guardarEnCache */

/* Inicio de responderJsonDeDatos */
// Network-first con no-store: el JSON actualizado en el servidor se ve
// sin cerrar/reabrir la PWA y sin depender de los headers HTTP de caché
// del hosting. La copia guardada solo se sirve sin red o ante un 5xx.
async function responderJsonDeDatos(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const resp = await fetch(req, {
      cache: "no-cache", // revalida con ETag; 304 no baja el JSON otra vez
      credentials: "same-origin",
    });
    if (resp.status === 304) {
      const respaldo = await cache.match(req, { ignoreSearch: true });
      if (respaldo) return respaldo;
      const fresco = await fetch(req.url, { cache: "no-store", credentials: "same-origin" });
      await guardarEnCache(cache, req, fresco);
      return fresco;
    }
    if (resp.status === 200) {
      await guardarEnCache(cache, req, resp);
      return resp;
    }
    if (resp.status >= 500) {
      // ignoreSearch: sirve la copia aunque la app pida ?v=<timestamp>.
      const respaldo = await cache.match(req, { ignoreSearch: true });
      if (respaldo) return respaldo;
    }
    return resp; // 404 y demás: se devuelve tal cual, no se enmascara.
  } catch {
    const respaldo = await cache.match(req, { ignoreSearch: true });
    return respaldo || Response.error();
  }
}
/* Fin de responderJsonDeDatos */

/* Inicio de responderNavegacion */
// Navegación HTML: network-first (con Navigation Preload si está
// activo), fallback a la página cacheada y luego a index.html.
async function responderNavegacion(event) {
  const req = event.request;
  const cache = await caches.open(CACHE_NAME);
  try {
    const precargada = event.preloadResponse ? await event.preloadResponse : null;
    const resp = precargada || (await fetch(req));
    await guardarEnCache(cache, req, resp);
    return resp;
  } catch {
    return (
      (await cache.match(req, { ignoreSearch: true })) ||
      (await cache.match("index.html")) ||
      Response.error()
    );
  }
}
/* Fin de responderNavegacion */

/* Inicio de responderShell */
// Shell (CSS/JS/fuentes/manifest): stale-while-revalidate. Se sirve lo
// cacheado al instante y se actualiza en segundo plano para la próxima.
async function responderShell(event) {
  const req = event.request;
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  const actualizar = fetch(req)
    .then(async (resp) => {
      await guardarEnCache(cache, req, resp);
      return resp;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(actualizar);
    return cached;
  }
  const resp = await actualizar;
  return resp || Response.error();
}
/* Fin de responderShell */

/* Inicio de responderCacheFirst */
// Resto (imágenes propias, etc.): cache-first con respaldo a red.
async function responderCacheFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  const resp = await fetch(req);
  await guardarEnCache(cache, req, resp);
  return resp;
}
/* Fin de responderCacheFirst */

/* Inicio de install del Service Worker */
// Instalación: precache del shell (rutas relativas) y activación inmediata.
// Cada archivo se añade por separado con cache:'reload' (copia fresca):
// si alguno aún no existe, el install NO falla, solo avisa en consola.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        SHELL.map(async (ruta) => {
          try {
            const resp = await fetch(ruta, { cache: "reload" });
            await guardarEnCache(cache, ruta, resp);
          } catch (e) {
            console.warn("[sw] no se pudo precachear", ruta, e.message);
          }
        })
      );
      // v28: NO skipWaiting automático. La versión nueva queda en
      // espera y la app muestra el modal Actualizar ahora / Ahora no.
    })()
  );
});
/* Fin de install del Service Worker */

/* Inicio de activate del Service Worker */
// Activación: borrar cachés de versiones viejas, activar Navigation
// Preload si el navegador lo soporta y tomar control de las pestañas.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      );
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          /* sin preload: la navegación sigue network-first normal */
        }
      }
      await self.clients.claim();
    })()
  );
});
/* Fin de activate del Service Worker */

/* Inicio de message del Service Worker */
// La página puede pedir activación inmediata de una versión nueva.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
/* Fin de message del Service Worker */

/* Inicio de fetch del Service Worker */
// Fetch: según el tipo de petición.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // solo se cachean lecturas
  const url = new URL(req.url);
  if (esNoCacheable(url)) return; // tiles y APIs: pasan directo a red
  if (esPeticionParcialOStreaming(req, url)) return; // video/audio/Range: directo a red, nunca a caché

  // 1) JSON de datos: network-first/no-store (siempre frescos).
  if (esJsonDeDatos(url)) {
    event.respondWith(responderJsonDeDatos(req));
    return;
  }

  // 2) Navegación HTML: network-first con fallback a caché.
  if (req.mode === "navigate") {
    event.respondWith(responderNavegacion(event));
    return;
  }

  // 3) Shell (CSS/JS/fuentes/manifest): stale-while-revalidate.
  const esShell =
    req.destination === "style" ||
    req.destination === "script" ||
    req.destination === "font" ||
    /\.(?:css|js|mjs|woff2?|ttf|otf)$/i.test(url.pathname) ||
    url.pathname.split("/").pop().toLowerCase() === "manifest.json";
  if (esShell) {
    event.respondWith(responderShell(event));
    return;
  }

  // 4) Resto (imágenes propias, etc.): cache-first con respaldo a red.
  event.respondWith(responderCacheFirst(req));
});
/* Fin de fetch del Service Worker */

/* Inicio de push del Service Worker */
// Push: mostrar la notificación.
self.addEventListener("push", (event) => {
  let datos = {};
  try {
    datos = event.data ? event.data.json() : {};
  } catch {
    datos = { body: event.data ? event.data.text() : "" };
  }
  const title = datos.title || "2DTODAY";
  const options = {
    body: datos.body || "",
    icon: "logo.png",
    badge: "icon-192.png",
    tag: datos.tag || "2dtoday",
    data: {
      url: datos.url || "./",
      eventId: datos.eventId || null,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
/* Fin de push del Service Worker */

/* Inicio de notificationclick del Service Worker */
// Clic en la notificación: abrir/enfocar la app y el evento.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url, eventId } = event.notification.data || {};
  const destino = new URL(url || "./", self.location.href).href;
  event.waitUntil(
    (async () => {
      const clientes = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // Si ya hay una pestaña de 2DTODAY, enfocarla y avisarle del evento
      // por postMessage (la app lo abre sin recargar cuando escuche
      // OPEN_EVENT). Como respaldo, si esa pestaña no está ya en la URL
      // del evento, navegarla a ella: al cargar, la app lee ?openEvent=
      // y abre el modal. Sin este respaldo, el clic no abriría el evento
      // en una pestaña que aún no escucha el mensaje.
      for (const cliente of clientes) {
        if (new URL(cliente.url).origin === self.location.origin) {
          await cliente.focus();
          if (eventId) {
            cliente.postMessage({ type: "OPEN_EVENT", eventId });
          }
          if (!cliente.url.includes(`openEvent=${encodeURIComponent(eventId || "")}`)) {
            await cliente.navigate(destino);
          }
          return;
        }
      }
      // Si no hay pestaña, abrir una nueva en la URL del evento.
      await self.clients.openWindow(destino);
    })()
  );
});
/* Fin de notificationclick del Service Worker */
