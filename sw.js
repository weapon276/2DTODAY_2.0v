// sw.js — Service Worker de 2DTODAY (v16).
//
// Estrategias de caché:
//  - Shell de la app (/, /index.html, /manifest.json, /styles.css, /js/app.js,
//    /logo.png, /icon-192.png): precache en install. Cada archivo se añade
//    por separado: si alguno aún no existe (p. ej. /js/app.js antes de que
//    se genere), el install NO falla, solo avisa en consola.
//  - Navegación HTML: network-first, con fallback a la /index.html cacheada
//    si no hay red (la app sigue abriendo sin conexión).
//  - CSS/JS/JSON del mismo origen: stale-while-revalidate (se sirve lo
//    cacheado al instante y se actualiza en segundo plano).
//  - NO se cachean: tiles de OpenFreeMap ni ninguna API (/api/* o dominios
//    externos). Los tiles cambian y las APIs deben ser siempre frescas.
//
// Push:
//  - 'push' muestra la notificación (title/body/icon/badge/tag/data.url).
//  - 'notificationclick' abre o enfoca la app y abre el evento con
//    ?openEvent=<id>; si ya hay una pestaña abierta, le manda un
//    postMessage { type: 'OPEN_EVENT', eventId } en vez de recargar.

const CACHE_VERSION = "v16";
const CACHE_NAME = `2dtoday-${CACHE_VERSION}`;

// Shell de la app: lo mínimo para abrir 2DTODAY sin conexión.
// (La hoja de estilos real vive en /styles/styles.css.)
const SHELL = [
  "./",
  "index.html",
  "manifest.json",
  "styles/styles.css",
  "js/app.js",
  "js/festivos.js",
  "js/audiencia.js",
  "js/categorias.js",
  "js/carreras.js",
  "js/map-style.js",
  "js/push-client.js",
  "styles/styles.css",
  "logo.png",
  "icon-192.png",
  "eventos.json",
  "lugares.json",
  "carreras.json",
  "publicidad.json",
  "escapadas.json",
  "rutas-de-comida.json",
  "perfectday/index.html",
  "gastronomia/index.html",
  "cuenta/index.html",
  "styles/perfectday.css",
  "js/perfectday.js",
];

// Orígenes que NUNCA se cachean (tiles y APIs externas).
function esNoCacheable(url) {
  return (
    url.pathname.includes("/api/") || // APIs propias (Ticketmaster, push...)
    url.origin !== self.location.origin // tiles OpenFreeMap, CDNs, imágenes externas
  );
}

// --- Instalación: precache del shell y activación inmediata. ---
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Uno por uno: un archivo ausente no tumba todo el precache.
      await Promise.all(
        SHELL.map(async (ruta) => {
          try {
            await cache.add(ruta);
          } catch (e) {
            console.warn("[sw] no se pudo precachear", ruta, e.message);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

// --- Activación: borrar cachés viejas y tomar control de las pestañas. ---
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

// --- Fetch: según el tipo de petición. ---
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // solo se cachean lecturas
  const url = new URL(req.url);
  if (esNoCacheable(url)) return; // tiles y APIs: pasan directo a red

  // 1) Navegación HTML: network-first, fallback a /index.html cacheada.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const resp = await fetch(req);
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, resp.clone());
          return resp;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match("index.html")) || Response.error();
        }
      })()
    );
    return;
  }

  // 2) CSS/JS/JSON del mismo origen: stale-while-revalidate.
  const esCacheable =
    req.destination === "style" ||
    req.destination === "script" ||
    url.pathname.endsWith(".json");
  if (esCacheable) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req);
        // Revalidación en segundo plano (no bloquea la respuesta).
        const actualizar = fetch(req)
          .then((resp) => {
            if (resp.ok) cache.put(req, resp.clone());
            return resp;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(actualizar);
          return cached;
        }
        const resp = await actualizar;
        return resp || Response.error();
      })()
    );
    return;
  }

  // 3) Resto (imágenes propias, etc.): cache-first con respaldo a red.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      if (cached) return cached;
      const resp = await fetch(req);
      if (resp.ok) cache.put(req, resp.clone());
      return resp;
    })()
  );
});

// --- Push: mostrar la notificación. ---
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

// --- Clic en la notificación: abrir/enfocar la app y el evento. ---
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
