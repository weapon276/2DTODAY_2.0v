# 2DTODAY v2.0

## Probar en tu computadora (sin Vercel)

**No abras `index.html` con doble clic.** El navegador bloquea `file://` los módulos JS, el manifest y los JSON (error CORS `origin null`).

1. En la carpeta del proyecto, haz doble clic en `iniciar.bat` (Windows) o corre `python server.py`.
2. Se abre `http://localhost:8000` — ahí sí carga todo.
3. Si lo abres por error con doble clic, la propia página ahora te muestra ese aviso en vez de quedarse en blanco.
 — Qué hacer hoy en Guadalajara y Jalisco

PWA estática en **GitHub + Vercel**, sin framework, sin VPS, sin Cloudflare.
Base de datos en JSON, mapa propio **MapLibre + OpenFreeMap** con estilo
"2DTODAY", SEO con páginas estáticas, publicidad patrocinada, carreras
calle por calle y notificaciones push en Vercel.

Sitio: https://www.2dtoday.com.mx/ — Contacto: contacto@2dtoday.com.mx

## Qué cambió respecto a v1.0 (cintia-main)

| Tema | v1.0 | v2.0 |
|---|---|---|
| Mapa | Google Maps + Places (10 de 16 categorías vacías, modo oscuro con filtro invert) | MapLibre + OpenFreeMap, estilo propio "2DTODAY" (`js/map-style.js`), modo oscuro real, todo Jalisco |
| Datos | 2,055 eventos sin limpiar (Lima, Madrid, fechas inválidas) | 533 eventos limpios, solo Jalisco (`scripts/limpiar-datos.py`) |
| Categorías | 16 de Google Places, sin Teatro | 20 categorías + filtro Carreras, con icono, color y etiqueta propios |
| SEO | Una sola URL, sin meta description, canonical ni JSON-LD | 318 páginas estáticas + sitemap con 325 URLs, robots.txt, JSON-LD |
| PWA | `theme_color #E76F51`, `orientation: portrait` | `theme_color #1D6A5E`, fondo `#FDFBF7`, `orientation: any` |
| Push | Cloudflare Worker con error de sintaxis en línea 420 (nunca llegaban) | Vercel Functions + Vercel Cron cada 15 min, sin Cloudflare |
| Publicidad | 1 anuncio placeholder con fecha 2030-01-01 | Esquema patrocinado (`is_sponsored`, `sponsor_level`), pin dorado, badge y sección |
| Seguridad | Claves de Google y Ticketmaster en texto plano en el HTML | Sin claves en el frontend ni en el repo; Ticketmaster por `/api/ticketmaster` |

Se respeta todo el diseño original: paleta `#1D6A5E #145247 #2A8C7C
#E6F2F0 #F5B027 #FEF8E7 #E91E63 #FCE4EC #2979FF #E3F2FD #10B981 #D1FAE5`,
fondo `#FDFBF7`, texto `#18181B / #52525B / #A1A1AA`, radios
8/12/16/24/28/999 px, tipografía **Plus Jakarta Sans**, iconos
**Material Symbols Rounded**. Variables dark originales, sin filtro invert.

## Estructura

```
index.html            App principal (PWA, mapa, lista, modales)
styles/styles.css     Estilos, responsive móvil/tablet/escritorio
js/app.js             Lógica: filtros, pines, lista, modales, geolocalización
js/categorias.js      20 categorías + filtro Carreras
js/map-style.js       Estilo propio 2DTODAY sobre el JSON de liberty
js/carreras.js        Pintado de rutas, estados, distancia Haversine
js/push-client.js     Cliente Web Push (Vercel, sin Cloudflare)
sw.js                 Service Worker v6 (push + notificationclick)
manifest.json         PWA corregida
eventos.json          533 eventos limpios (generado, no se edita a mano)
lugares.json          114 lugares (generado por Overpass precalculado)
carreras.json         2 carreras (ver abajo)
publicidad.json       1 anuncio patrocinado migrado
dataset_eventbrite.json  Fuente original sin limpiar (2,055 eventos)
scripts/limpiar-datos.py      Limpieza de eventos y lugares
scripts/validar-carreras.py   Validación de carreras.json
scripts/generar-paginas-seo.py  Páginas estáticas + sitemap
scripts/actualizar-lugares.py   Fusiona respuestas Overpass por zona
scripts/generar-consultas-jalisco.py  16 consultas Overpass por zona
api/push/subscribe.js api/push/unsubscribe.js api/push/send.js
api/cron/push.js      Cron cada 15 min: avisa eventos que empiezan en 1 h
api/ticketmaster.js   Proxy a Ticketmaster (key solo en Vercel)
api/_helpers.js       KV / almacenamiento local (solo desarrollo)
dist-seo/             318 páginas SEO generadas
public/robots.txt public/sitemap.xml
legal/                6 páginas legales (con huecos [COMPLETAR])
.github/workflows/    CI, limpieza+SEO diaria, lugares semanal
```

## Desplegar en Vercel / GitHub (paso a paso)

1. **⚠️ ANTES DE PUBLICAR — rotar ambas claves (obligatorio).** En v1.0
   las claves de Google Maps y de Ticketmaster estaban en texto plano en
   el HTML público. **Rótalas en Google Cloud y en Ticketmaster** y
   borra las viejas. En v2.0 no hay ninguna clave en el repo ni en el
   frontend: se verificó con búsqueda de texto. No vuelvas a pegarlas
   en ningún archivo.
2. Crea el repo en GitHub y sube esta carpeta (rama `main`).
3. En Vercel: **Add New → Project → importa el repo**. Framework: None.
   Build Command: vacío. Output Directory: `.`. Vercel despliega solo
   con cada push a `main`; cada PR genera una URL de preview sin tocar
   la web en vivo.
4. Variables de entorno en Vercel (**Settings → Environment Variables**,
   nunca en el repo; ver `.env.example`):
   - `TICKETMASTER_KEY`: clave nueva, ya rotada.
   - Push: ya no va por Vercel; se despliega el Worker de
     `cloudflare/` con su secreto VAPID (ver `cloudflare/README.md`).
5. Dominio: conecta `www.2dtoday.com.mx` en Vercel → Domains.
6. Prueba: abre la preview, da corazón a un evento futuro, acepta
   notificaciones y abre un evento con `?openEvent=<id>`.

## Datos: cómo correr la limpieza y el SEO

```bash
npm install
python3 scripts/limpiar-datos.py --origen . --salida .
python3 scripts/validar-carreras.py
python3 scripts/generar-paginas-seo.py
npm test   # node --check de todos los JS
```

- `limpiar-datos.py` filtra solo Jalisco (Guadalajara, Zapopan,
  Tlaquepaque, Tlajomulco, Tonalá), elimina fechas vacías/inválidas,
  eventos fuera de Jalisco, duplicados por nombre+fecha+recinto y
  venue_name corrupto del scraper. **No inventa** coordenadas, horas,
  imágenes ni URLs. Informe en `scripts/informe-limpieza.json`.
- `generar-paginas-seo.py` genera `dist-seo/`: `/hoy`, `/fin-de-semana`,
  `/conciertos`, `/bazares`, `/eventos/<slug>` (200, límite
  `MAX_PAGINAS_EVENTOS`; 95 eventos futuros posteriores a 2027-02-20
  quedan fuera hasta subir ese límite) y `/lugares/<slug>` (114),
  cada una con meta, canonical y JSON-LD, más `public/sitemap.xml`
  (325 URLs). Los rewrites en `vercel.json` sirven esas rutas limpias.
- Lugares: Overpass **solo precalculado, nunca en vivo por visitante**.
  `scripts/generar-consultas-jalisco.py` genera 16 consultas por zona;
  `scripts/actualizar-lugares.py` las fusiona y deduplica.
  Atribución obligatoria en el mapa: © OpenStreetMap contributors.

## Push con Cloudflare (favoritos con corazón)

El push principal es el Worker de Cloudflare de Alan, corregido en
`cloudflare/` (ver `cloudflare/README.md` para desplegarlo paso a
paso). El Worker original no entregaba porque su `index.js` tenía un
error de sintaxis en la línea 420 — un `await writeIndex(...)`
duplicado fuera de `scheduled()` — y no se desplegaba.

Ahora: corazón en un evento → permiso → suscripción con la VAPID
pública del Worker (`cintia.weapon276.workers.dev`, URL configurable
en `CLOUDFLARE_PUSH_URL` de `js/push-client.js`) → `POST /schedule`
con el evento favorito. El cron avisa **1 día antes** y **1 hora
antes**, sin duplicar; quitar el corazón manda `/unsubscribe` de ese
evento. La VAPID privada vive solo como secreto en Cloudflare
(`wrangler secret put VAPID_PRIVATE_KEY`), nunca en el repo ni en el
frontend. CORS solo para los dominios de Alan y localhost.
`api/push/*` de Vercel queda como código anterior sin usar por el
frontend; ya no hacen falta variables VAPID/KV en Vercel para push.

## Publicidad patrocinada

Un negocio patrocinado se marca en el JSON con `is_sponsored: true`,
`sponsor_level: "gold" | "silver"` y `sponsor_name`. La app lo muestra
con pin dorado con anillo y pulso, tarjeta arriba con badge
"Patrocinado" y en el apartado de publicidad (tarjeta "Anúnciate aquí"
y modal con contacto). `publicidad.json` trae el anuncio original
migrado a ese esquema, sin la fecha 2030 como evento (`start_date: ""`).

## Carreras

Ver `carreras.json` y `js/carreras.js`. La ruta se pinta siguiendo la
geometría real calle por calle (GeoJSON LineString, giro por giro),
nunca en línea recta: borde blanco, relleno magenta `#E91E63` en curso,
amarillo `#F5B027` para el tramo seleccionado, punteada antes de
empezar, pin A verde `#1D6A5E` en salida y pin meta magenta en llegada.
Estados **Próxima / En curso / Terminada** según fecha y hora; fuera
de su ventana la ruta se oculta y las calles se liberan. El modal dice
entre qué calles va, tramo por tramo, con distancia real calculada de
la geometría, horarios de cierre por tramo y distancia total.

**Cómo añadir una carrera nueva: solo edita `carreras.json`, sin tocar
código.** Copia una entrada existente y rellena la misma estructura de
evento (`id, name, start_date, start_time, latitude, longitude,
venue_name, venue_city, summary, image_url, url, category,
categoryLabel, color, audience, accessibility`) más `end_date`,
`end_time`, `route` (LineString con coordenadas `[lng, lat]` siguiendo
las calles reales), `streets` (cada tramo con `name, from, to,
distance_km, closure_start, closure_end`), `start_street`,
`end_street`, `start_point_name`, `end_point_name` y `route_status`.
Si el recorrido no está publicado, pon `route_status: "por confirmar"`,
`route.coordinates: []`, `streets: []` y `start_street` /
`end_street: "por confirmar"`: se muestra solo el pin del recinto, sin
inventar calles. Luego corre `python3 scripts/validar-carreras.py`:
exige al menos 2 coordenadas si hay ruta, tramos con from/to y que la
suma de tramos coincida con la geometría (±0.05 km).

## Fase futura: registro / login

**No implementado en v2.0, a propósito.** La app ya tiene el
placeholder "Mi cuenta" (botón en el header) con estado solo local:
explica que el registro llega después y que por ahora avisos y
favoritos viven solo en este dispositivo. Cuando se haga, se añadirá
autenticación (por ejemplo Auth de Vercel/Supabase) como una capa
aparte — `js/app.js` y las Functions ya separan cliente y servidor —
sin cambiar la arquitectura (mismo repo, mismo JSON, mismo mapa).

## Qué falta por confirmar (no publicar hasta resolverlo)

- **Rotar las claves de Google y Ticketmaster** (ver arriba).
- **Nombre del responsable / razón social**: 9 huecos `[COMPLETAR]` en
  las 6 páginas legales (cookies tiene 3: responsable, analítica y red
  publicitaria). Sin eso, no publicar las legales ni apelar a AdSense.
- **Hora del Mercadito Jacaranto del dom 20 dic 2026**: en la lista
  semanal del 10 dic aún no estaba publicada; no usar la hora
  11:00–18:00 de la demo como verificada.
- **Ruta del Circuito de las Estaciones 2026-12-13**: el organizador
  no publicó el recorrido por calles; en `carreras.json` está como
  "por confirmar" (ver `RESUMEN-V2.md`).
- **Foto/flyer oficial** para los artículos editoriales de AdSense y
  acceso a Vercel del responsable.
- Subir `MAX_PAGINAS_EVENTOS` en `scripts/generar-paginas-seo.py` si
  se quieren páginas para los 95 eventos futuros posteriores a
  2027-02-20.

Ver `RESUMEN-V2.md` con los conteos reales de la limpieza.

## Fusión final (14 dic 2026): v2 + original, sin quitar nada

Validación: `https://2dtoday.com.mx/` en vivo y el `index.html` del zip
`cintia-main` son idénticos byte a byte (279,757 bytes). De ese original
se restauró exacto, funcionando sobre el mapa y colores de la v2:

- **Sidebar-top centrada**: logo + 2DTODAY + "Eventos en Guadalajara",
  close-btn, lang-badge `AUTO · ES` (`toggleLanguageModal`, modal de idioma
  es/en/fr/pt/de), city-selector (`openCitySelector`, Guadalajara activa;
  Monterrey/CDMX/Edomex próximamente), search-field "Buscar evento, lugar...",
  gps-button "Buscar cerca de mí" (`searchNearMe`), ads-button
  "Anúnciate aquí / Llega a miles de personas" (`openAdsModal`, planes
  $199/$499/$1,499) y footer social/legal (enlaces a `legal/*.html`).
- **Header original**: menu (`toggleSidebar`), tema (`toggleTheme`),
  favoritos corazón (`toggleFavoritesView`), tune
  (`toggleDateFilterPanel(event)`), más los botones v2 de avisos, prueba
  push y mi cuenta. Botón de categorías con submenú agrupado y buscador,
  píldoras de categoría en la sidebar, chips de fecha v2.
- **`toggleEscapaditas()`** + sidebar-right Escapadas/Tours con su
  sidebar-top, `closeEscapaditas()`, input de ubicación y
  `updateEscapaditasLocation()`. Se respeta `ESCAPADITAS_ENABLED = false`
  del original: el panel abre con vista previa de lugares de Jalisco
  fuera de Guadalajara; al ponerlo en `true` usa geolocalización.
- **`toggleHelpPanel()`** + panel de ayuda completo (colores del mapa y
  consejos), botón help-fab.
- **Calendario original completo**: "Filtrar por fecha", botones rápidos
  (Cualquier fecha, Hoy, Mañana, Este fin de semana), calendario único de
  rango (chevron_left/right, `changeCalendarMonth(-1/1)`, L M M J V S D,
  `calendarDays`, hint "Selecciona la fecha de inicio", Done
  `closeDateFilterPanel`), Desde/Hasta. Seleccionar rango filtra lista y pines.
- **Días festivos dinámicos** (`js/festivos.js`, reglas exactas del
  original, 19 temas: posadas, navidad, día de muertos, independencia,
  san valentín, etc.): festive-banner, festive-confetti (nieve en su
  temporada y piezas de colores en las demás), splash con saludo,
  badge festivo y píldora en el mapa. Sin inventar fechas.
- **Modales exactos como la imagen**: foto hero, corazón favorito en
  círculo blanco arriba a la derecha, X en círculo negro, título, sede
  con `location_on`, ciudad, fecha/hora, "Cómo llegar" y "Compartir"
  lado a lado, AUDIENCIA y ACCESIBILIDAD con iconos circulares
  (`js/audiencia.js`: `AGE_CATEGORIES`, `ACCESSIBILITY_CATEGORIES`,
  `buildIconRow`, `detectEventAudiences`, `detectEventAccessibility`),
  descripción y botón verde grande "Más Detalles" a todo el ancho.
  También idioma, ciudad, publicidad, ruta (Google Maps/Waze/Apple Maps),
  ayuda e instalar. ESC y clic en fondo cierran.
- **Favoritos (en v16 volvió a Cloudflare, ver Novedades v16)**: modo exacto original
  (`2dtoday_favorites_v1` en localStorage, `isFavorite`, `toggleFavorite`,
  `toggleFavoriteById`, `toggleFavoritesView` con pines rojos `#E11D48`,
  corazón favorite/favorite_border, toast "Agregado a favoritos ❤️").
  Se eliminó la URL del Worker de Cloudflare: al agregar a favorito la
  suscripción push va a `api/push/subscribe` en Vercel
  (`js/push-client.js`, rutas relativas para Laragon). En Laragon/local
  sin VAPID avisa con toast claro y el favorito se guarda igual.
  El Worker viejo no entregaba porque su `index.js` tenía un error de
  sintaxis en la línea 420 que impedía desplegarlo.
- **Se mantuvo toda la v2**: mapa MapLibre+OpenFreeMap estilo propio
  (calles/nombres con colores 2DTODAY, todo Jalisco, Ver Jalisco /
  Ver Guadalajara), iconos v2, paleta exacta, pines dinámicos con pulso
  hoy y patrocinado dorado, `carreras.json` calle por calle, publicidad
  patrocinada, SEO (318 páginas, sitemap 325 URLs), push Vercel, PWA
  (sw v8), datos limpios (533/114/2), rutas relativas para Laragon
  `https://localhost/2d2.0/`, manifest relativo, imágenes sin 403.
- No se reintrodujo Google Maps Places, claves en frontend, Cloudflare,
  rutas absolutas ni inversión de color en oscuro.

En Laragon: proyecto en `C:/laragon/www/2d2.0/`, abrir
`https://localhost/2d2.0/` y Ctrl+Shift+R la primera vez (sw v8).

## Actualización 15 dic 2026 (arreglos + Perfect Day + Escapadas + rutas de comida)

- **Calendario:** `toggleDateFilterPanel(event)` abre el panel y **no se cierra**
  al elegir fechas, botones rápidos ni clic fuera. Solo **Done**
  (`closeDateFilterPanel`) aplica y cierra; ESC cierra sin aplicar.
- **Sidebar:** `toggleSidebar()` abre/cierra en móvil, tablet y escritorio
  (`.open` + `body.sidebar-open/sidebar-closed`); clic en mapa, overlay o
  fuera de la sidebar en móvil la cierra.
- **Categorías PWA:** botón y píldoras compactos en celular, scroll horizontal.
- **Vista del mapa:** un solo botón centrado que despliega animado
  “Ver Guadalajara” / “Ver Jalisco”.
- **Footer:** compacto y responsive dentro de la sidebar; su franja de
  anuncios muestra **solo** `publicidad.json` con `is_sponsored`.
- **Tema:** siempre **claro al abrir**; oscuro solo con el botón de tema.
- **Perfect Day:** botón “Armar mi Perfect Day” → `perfectday/` (en Vercel
  `/perfectday`, en Laragon `https://localhost/2d2.0/perfectday/`).
  Cuestionario completo (compañía, personas, destino/ubicación, fecha,
  actividades, presupuesto, gustos, cuánto caminar) y planes generados con
  `eventos.json`, `lugares.json`, `carreras.json`, `publicidad.json`,
  `escapadas.json` y `rutas-de-comida.json` reales. Mapa MapLibre propio con
  ruta punteada y pines numerados, “Quiero este plan” guarda en
  `localStorage` (`2dtoday_perfectday_plans_v1` + favoritos). Precio no
  publicado se muestra como “Precio sin publicar”. Patrocinados se sugieren
  ligeramente y siempre con etiqueta **Patrocinado**.
- **SEO/AdSense:** cada evento tiene página propia canónica
  `https://www.2dtoday.com.mx/eventos/<slug>/` (533 eventos + 114 lugares +
  hubs + `/perfectday` + legales = 662 URLs en `sitemap.xml` raíz y
  `public/sitemap.xml`). `https://www.2dtoday.com.mx/<slug>` también resuelve
  a la misma página por rewrite final en `vercel.json`, pero la **canónica es
  `/eventos/<slug>/`** para no duplicar contenido en Google. `robots.txt` y
  `sitemap.xml` van en la raíz. `ads.txt` existe en raíz y `public/`, pero
  con TODO: falta reemplazarlo por la línea de la cuenta AdSense confirmada
  de Alan (no se inventó pub-ID).

### escapadas.json (tours patrocinados)

Hoy es `[]`: no hay tours pagados reales capturados, y el panel dice
“Por el momento no tenemos escapadas disponibles”. Plantilla de un tour
(solo se muestra si `active !== false`, `is_sponsored: true` y no es plantilla):

```json
[{
  "id": "tour-ejemplo", "name": "Nombre real del tour",
  "start_date": "2027-01-10", "start_time": "09:00",
  "latitude": "20.67", "longitude": "-103.34",
  "venue_name": "Punto de salida real", "venue_city": "Guadalajara",
  "summary": "Descripción real del tour", "image_url": "", "url": "",
  "category": "events", "categoryLabel": "Tour", "color": "#E91E63",
  "audience": {"adults": true, "teens": true, "kids": true, "bebes": false},
  "accessibility": {"wheelchair": false, "pet": false, "smokeFree": true},
  "is_sponsored": true, "sponsor_level": "gold", "sponsor_name": "Negocio",
  "active": true, "origin_city": "Ciudad de México",
  "destination_city": "Guadalajara", "destination_state": "Jalisco",
  "price": "$999 MXN por persona"
}]
```

### rutas-de-comida.json (rutas de tacos/hamburguesas/pizza…)

Hoy es `[]`: en los datos actuales no hay negocios de comida patrocinados
con coordenadas verificadas, así que la categoría “Rutas de comida” lo dice
honestamente en vez de inventar taquerías. Plantilla:

```json
[{
  "id": "ruta-tacos-centro", "name": "Ruta de tacos del Centro",
  "cuisine": "tacos", "summary": "Descripción real", "active": true,
  "is_sponsored": true, "sponsor_level": "gold", "sponsor_name": "Negocio",
  "venue_city": "Guadalajara",
  "stops": [
    {"id":"parada-1","name":"Negocio real","latitude":"20.67","longitude":"-103.34",
     "venue_name":"Dirección real","venue_city":"Guadalajara","summary":"",
     "image_url":"","url":"","is_sponsored":true,"price":""}
  ]
}]
```

Al capturar rutas reales se pintan parada por parada con pines numerados y
línea punteada; paradas patrocinadas van en dorado con etiqueta Patrocinado.

## Actualización 15 dic 2026 (2): cierre de paneles, sidebar compacta, URL por ID

- **Submenú de categorías:** se cierra con la X, al elegir categoría, con ESC,
  al hacer clic en cualquier otro lado (mapa, header, sidebar; listener
  global en fase de captura, exentos el botón de categorías y el interior
  del submenú para buscar) y al abrir cualquier otro modal/panel
  (evento, idioma, ciudad, publicidad, ayuda, calendario, escapaditas,
  favoritos, ruta, vista Guadalajara/Jalisco) vía `closeAllPanels(excepto)`,
  llamado desde todas las funciones `open*`/`toggle*`. Abrir categorías
  también cierra los demás. El calendario sigue cerrándose solo con Done
  (ESC cancela): abrirlo cierra el submenú, pero nada lo cancela por ti.
- **Sidebar:** causa del fallo: el header (menú) estaba debajo de la sidebar
  (z-index 1000 < 2000) y no se podía tocar con ella abierta, y el
  `app-footer` original era `position:absolute`. Ahora sidebar +
  sidebar-top + events-scroll + app-footer son un solo bloque flex que se
  oculta entero (`visibility` + `pointer-events`), el menú queda siempre
  accesible encima, y cierra con menú, X, ESC, overlay o clic en mapa/fuera
  en móvil. En escritorio también se cierra/reabre con el menú; ya no se
  fuerza abierta tras cerrarla. `aria-expanded` e icono menu/close al día.
- **sidebar-top compacta:** marca/logo más chicos, idioma+ciudad en una
  fila, buscador 40px, botones Buscar cerca de mí / Armar mi Perfect Day /
  Anúnciate aquí de 44-46px. `events-scroll` se queda la mayor parte de la
  altura. El patrocinado de `publicidad.json` va fijo/sticky justo debajo
  de “Qué hacer”, visible sin scroll; ya no se duplica en el footer
  (footer compacto solo social/legal/ayuda).
- **URL independiente por evento (SEO/AdSense):** cada evento tiene su
  página en `https://www.2dtoday.com.mx/<id-del-evento>/`
  (ej. `https://www.2dtoday.com.mx/KidZaniaGuadalajara1/`), generada por
  `scripts/generar-paginas-seo.py` en `dist-seo/<id>/index.html` solo con
  datos existentes de `eventos.json`, con canonical a esa URL, meta/OG/
  JSON-LD Event, audiencia/accesibilidad, enlaces a /hoy, /conciertos,
  /perfectday y espacio publicitario etiquetado (sin pub-ID inventado).
  `/eventos/<slug>/` sigue resolviendo a la misma página con canonical a
  `/<id>/`; el sitemap lista solo `/<id>/` (662 URLs: 533 eventos +
  114 lugares + 2 carreras + 1 publicidad + 4 hubs + /perfectday +
  6 legales + raíz).
  IDs sanitizados sin acentos/espacios (`D2026.1` → `D2026-1`,
  `El misterio de navidad - Dic 12` → `El-misterio-de-navidad-Dic-12`);
  los 11 ids duplicados se desambiguan con sufijo de fecha
  (`SamsonetDaliladeSaintSans-2026-12-12`); un id reservado llevaría
  prefijo `evento-`. En `vercel.json` el rewrite `/:id` →
  `/dist-seo/:id/index.html` va al final, tras hubs, /perfectday, legales
  y /eventos//lugares/ (los archivos estáticos se sirven antes que los
  rewrites en Vercel, así que manifest/sw/api no se tapan).
  En la app, “Más Detalles”, “Página del evento” y Compartir enlazan a
  la página donde está alojada la app (ver 404 en subruta, abajo). La
  fuente oficial sigue enlazada en el modal.
- **Modales (15 dic 2026):** todos se cierran tocando cualquier parte
  del mapa o fuera de su tarjeta, no solo con la X (overlay + listener
  global en captura + clic en el mapa). Única excepción: el calendario,
  que solo se cierra con Done (ESC cancela).
- **Más Detalles siempre existe:** eventos `/<id>/`, lugares
  `/lugares/<slug>/`, carreras `/carreras/<id>/`, publicidad
  `/publicidad/<id>/`, escapadas `/escapadas/<id>/` y rutas
  `/rutas-de-comida/<id>/`, generadas en `dist-seo/` con la información
  existente. En Laragon se resuelven desde la raíz de la app
  (`import.meta.url`), con o sin barra final en la URL. Valida los 650
  enlaces contra disco con `npm run validar`.
- **events-scroll:** solo "Qué hacer" + patrocinado de `publicidad.json`
  + chips de fecha + lista de eventos. Sin fila de píldoras de
  categorías (`cat-groups` eliminado); las categorías se eligen con el
  botón flotante y su submenú.
- **404 en GitHub Pages/Laragon (corregido 15 dic 2026):** la URL bonita
  `/<id>/` solo se usa en el dominio de producción
  (`www.2dtoday.com.mx` / `2dtoday.com.mx`, Vercel con rewrite). En
  cualquier otro host la app vive en subruta (Laragon
  `https://localhost/2d2.0/`, GitHub Pages
  `https://weapon276.github.io/<repo>/`), así que “Más Detalles”,
  “Página del evento” y Compartir enlazan al archivo estático real
  `dist-seo/<id>/` dentro de la subruta, resuelto desde la raíz de la
  app (`APP_ROOT`); igual lugares/carreras/publicidad/escapadas/rutas.
  Los enlaces internos de las páginas SEO y de `legal/*.html` también
  son relativos según profundidad (`../../`, `../../../`, `../`), así
  que funcionan en subruta y en Vercel raíz. El canonical/og/JSON-LD
  de cada página sigue siendo `https://www.2dtoday.com.mx/<id>/`: esa
  URL bonita funcionará al publicar en Vercel con el dominio.
- Service worker **v12**: en Laragon/GitHub Pages haz Ctrl+Shift+R la
  primera vez para salir del caché anterior.

## Novedades v13 (16 dic 2026)

- **Pines de tamaño constante** a cualquier zoom (px fijos, `pitchAlignment/rotationAlignment: 'viewport'`).
- **Header limpio:** menú, tema, corazón de favoritos y fecha. Sin campanita ni cuenta en el header. Favoritos de eventos pasados se ocultan (no se borran del dispositivo).
- **Sidebar-top compacta** y `events-scroll` con altura real: solo eventos y publicidad.
- **Calendario:** rango filtra mapa y lista; días pasados bloqueados; solo cierra con Done (ESC cancela).
- **Ver Guadalajara / Ver Jalisco** preparado para otros estados (Monterrey, CDMX, Edomex próximamente).
- **Gastronomía** (`gastronomia/`): solo negocios que pagan publicidad (`rutas-de-comida.json`); hoy vacío honesto, sin restaurantes inventados. Ficha, mapa, Agregar a mi día y reseñas con moderación.
- **Perfect Day:** fecha por rango en varios días, barra «Mi día · N plan(es)», panel Mi día editable, planear con amigos con código tipo `HKQR5Z`, votos con corazón, propuestas automáticas desde eventos/lugares reales, guardar con .ics/compartir/cómo llegar.
- **Cuenta** (`cuenta/`): registro, login y dashboard (Perfect Day, grupos, viajes, reseñas, canjear código). Backend en Vercel Functions `api/auth/*`, `api/planes/*`, `api/grupos/*`, `api/resenas/*` con scrypt+salt, cookie httpOnly, validación anti-inyección (sin SQL; claves KV validadas), rate limiting y errores genéricos. **Sin backend** (Laragon/GitHub Pages) funciona en modo local etiquetado; la cuenta real requiere publicar en Vercel y configurar `KV_REST_API_URL`/`KV_REST_API_TOKEN` (o Upstash) y `SESSION_SECRET` — ver `.env.example` paso a paso. Sin KV la API responde 503 honesto, nunca finge guardar.
- **AdSense:** sin anuncios en app/mapa/login/dashboard/modales; bloque «Publicidad» solo en páginas con contenido editorial, con script comentado y marcador `TODO-PUB-ID`. El pub-ID **no está confirmado** por Alan: al confirmarlo, descomentar el bloque, dejar en `ads.txt` la línea `google.com, pub-XXXX, DIRECT, f08c47fec0942fa0`, publicar en www.2dtoday.com.mx y pedir revisión. Nadie puede garantizar la aprobación de Google. Detalle en `DATOS-SEO-ADSENSE.md`.
- **Datos Jalisco:** `lugares.json` 114/114 enriquecidos (descripción, ciudad, categoría, audiencia, accesibilidad, cómo llegar; zona/fuente vacías donde no hay dato, sin inventar). `escapadas.json` y `rutas-de-comida.json` siguen `[]` hasta tener pagados reales; plantillas en `escapadas.plantilla.json` y `rutas-de-comida.plantilla.json`.
- **Código comentado en español:** cada función con `/* Inicio de … */` y `/* Fin de … */` en `js/*.js` y `api/**/*.js`.
- Aviso de cookies Solo esenciales/Aceptar. Service worker v13: en Laragon/GitHub Pages hacer Ctrl+Shift+R la primera vez.

### Pendientes honestos
Confirmar pub-ID de AdSense, nombre del responsable en legales (9 huecos `[COMPLETAR]`), variables KV en Vercel para cuenta real, negocios/tours pagados reales para gastronomía/escapadas, moderación de reseñas manual (aprobar en KV), sin recuperación de contraseña (requiere correo transaccional).

## Lugares reales por categoría y colores de Alan (v14, 2026-12-16)
`lugares.json`: 155 lugares reales de Jalisco (41 agregados). Museos 30 `#114711`, Galerías 12 `#ca2c92`, Biblioteca 25 `#004040`, Parques 7 `#a8e0a8`, Cines Alternativos 4 `#fffaaa`, Acuarios 2 `#a1dede`, Centro de Diversiones 8 `#801459` (Los Valentinos, Natural Adventure Fun Park, Fun Mountain, KidZania Guadalajara, Inflalandia Quack, Skyfun Pabellón, Skyfun Centro Sur y FlipOut Tlaquepaque, todos verificados con coordenadas), Estadios 4 `#008080`, Boliches 3 `#228b22`, Danza & Baile 2 `#f7b2dc`, Monumentos 57, Teatro 1. Desfiles `#9d6306` y Circos `#cca300` quedan como categoría con 0 lugares fijos (son eventos temporales; no se inventó pin). Selva Mágica no se incluyó porque cerró el 1 de septiembre de 2026. Fuentes: SIC Secretaría de Cultura (galerías), sitios oficiales y directorios con coordenadas; sin horarios/precios/audiencia inventados. Pines de colores claros llevan icono oscuro legible.
JSON publicitarios: `escapadas.json` y `rutas-de-comida.json` siguen `[]` en producción. Demo en mapa con JSON demo separados (`demo:true`) en `~/workspace/2dtoday-demo-publicidad-mapa/`: publicidad-demo.json, escapadas-demo.json, rutas-de-comida-demo.json.

## Novedades v15 (16 dic 2026) — sin cuenta, todo en el dispositivo

- **Sin login, sin registro, sin base de datos:** se quitaron los formularios
  de acceso y las APIs `api/auth`, `api/planes`, `api/grupos` y
  `api/resenas`. El botón de cuenta volvió al header (icono
  `account_circle`, junto a tema/corazón/fecha) y abre `cuenta/`, un
  panel con Mi día/Perfect Day guardados, salidas en grupo, viajes/planes,
  reseñas y canje de invitación. Todo se guarda en `localStorage` del
  dispositivo. Ya no se muestran letreros técnicos de modo local/backend.
  (La única API con almacenamiento que queda es push, `api/push/*`.)
- **Código de invitación funcional sin servidor:** el enlace de invitación
  lleva el plan completo codificado en el propio enlace (`#grupo=...`).
  Quien lo abre en cualquier celular —en Vercel, GitHub Pages o Laragon—
  ve el plan, se une con su nombre, vota y propone; al compartir de vuelta
  su enlace actualizado, los demás ven sus cambios. El código corto tipo
  `HKQR5Z` es el identificador de la salida: pegando el enlace completo
  siempre entras; con solo el código entras si esa salida ya está guardada
  en tu dispositivo. No hay sincronización en tiempo real entre celulares
  (eso sí pediría un servidor, y no se usa ninguno). Todo lo que viene en
  el enlace se valida y sanitiza antes de guardarse.
- **Sin menciones a publicidad para el usuario:** escapadas y gastronomía
  muestran estados vacíos neutros ("Por el momento no tenemos escapadas
  disponibles" / "Por el momento no tenemos restaurantes disponibles").
  Cuando exista un tour o negocio, solo lleva un pequeño letrero
  "Patrocinado" en su tarjeta/ficha. El pin dorado se queda.
- **Pestañita de la sidebar:** handle discreto en el borde, visible con la
  sidebar abierta y cerrada, toque o arrastre para retraer/sacar, además
  del botón menú, la X y el clic fuera.
- **Ruta en el mapa de la app:** en cada detalle (eventos, lugares,
  carreras, negocios) junto a Cómo llegar y Compartir está el botón
  **Ruta**: A pie o En carro, desde tu ubicación (con permiso) o desde el
  centro del mapa, dibujada por calles reales con OSRM público
  (`router.project-osrm.org`, sin clave), distancia y tiempo estimado,
  encuadre automático y botón Quitar ruta. Uso justo: el servidor demo de
  OSRM es para uso ligero; si el tráfico crece, migrar a un ruteador propio
  o a un proveedor con clave y cambiar solo la URL base en `js/app.js`.
- Service worker **v15**: en Laragon/GitHub Pages hacer Ctrl+Shift+R la
  primera vez.

## Novedades v16 (16 dic 2026) — rutas en mapa, tarjetas compactas, push Cloudflare, patrocinado grande, scroll solo publicidad

- **Rutas de comida en el mapa:** coordenadas validadas de verdad en
  toda la app (`""` ya no se convierte en 0,0; rango de México). La
  ruta pinta su pin principal con su `latitude/longitude` en Todas y
  en Rutas de comida, pines numerados de cada parada con coordenadas
  y línea punteada si hay 2+ paradas; el filtro Hoy no las esconde
  (son permanentes). Tocar pin/parada abre detalle con Cómo llegar,
  Compartir, Ruta a pie/carro, Más Detalles y enlace a ficha/reseñas
  de Gastronomía. `rutas-de-comida.json` de producción sigue `[]`
  hasta que exista un negocio real; la plantilla va separada.
- **Tarjetas compactas en events-scroll:** foto angosta, título y
  descripción con límite de líneas, iconos audiencia/accesibilidad
  pequeños, badges y botones compactos; se ven varias en celular y
  computadora sin quitar información ni botones.
- **Push con Cloudflare:** Worker original de Alan recuperado y
  corregido en `cloudflare/` (error de sintaxis línea 420), con
  `wrangler.json` (KV `SUBSCRIPTIONS`, cron cada minuto, VAPID
  pública que ya tenía) y guía de despliegue. Corazón → permiso →
  suscripción → `/schedule`; avisos 1 día antes y 1 hora antes sin
  duplicar; quitar corazón → `/unsubscribe` de ese evento. Falta que
  Alan despliegue con `wrangler deploy` y ponga el secreto
  `VAPID_PRIVATE_KEY` en su Cloudflare (ver `cloudflare/README.md`).
- **Patrocinado grande:** `sponsored-sticky-ad` prominente sticky
  bajo "Qué hacer": alto, degradado dorado/ámbar, imagen/logo si
  `publicidad.json` lo trae o icono, texto grande, letrerito
  Patrocinado y sombra; es lo que más resalta, sin tapar lista/footer.
- **events-scroll solo publicidad:** en la lista del scroll solo se
  muestran eventos/anuncios de `publicidad.json` activos
  (`listaPublicidadScroll()` en `js/app.js`), con tarjeta compacta y
  letrerito Patrocinado, y el conteo "Qué hacer N resultados" refleja
  eso. El sticky grande muestra el principal y debajo van las
  tarjetas de `publicidad.json`, en orden. El mapa sigue mostrando
  eventos, lugares, carreras y rutas según categoría/buscador/fecha
  (`visibles()`); si buscador/categoría no coincide con publicidad,
  la lista muestra mensaje neutro sin meter eventos ajenos.
  **Para revertirlo:** en `renderLista()` cambiar
  `const listaScroll = listaPublicidadScroll();` por
  `const listaScroll = listaMapa;` y el conteo/lista vuelven a ser
  los eventos filtrados como antes.
- Service worker **v16**: en Laragon/GitHub Pages hacer Ctrl+Shift+R
  la primera vez.
- **Mapa libre en toda su superficie (v17):** causa del bloqueo era
  `.overlay.show`: con la sidebar/escapaditas abiertas en celular
  cubría toda la pantalla con `pointer-events:auto` y blur, y la
  mitad visible del mapa no se podía arrastrar ni acercar. El overlay
  ya no se muestra ni captura toques; clic en el mapa sigue cerrando
  sidebar/modales. Todos los contenedores transparentes o cerrados
  (header, categorías, vista, banner festivo, confetti, toast,
  paneles/modales cerrados, cookies, info de ruta, install banner)
  son `pointer-events:none` y solo sus botones/pines capturan.
  MapLibre con dragPan/scrollZoom/touchZoomRotate/doubleClickZoom/
  keyboard/boxZoom activos, `cooperativeGestures:false`, sin
  `maxBounds` y `minZoom:4` para alejar y moverse a otra parte de
  Jalisco en celular y computadora, con sidebar abierta y cerrada.
- Service worker **v17**: Ctrl+Shift+R la primera vez.
