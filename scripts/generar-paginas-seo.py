#!/usr/bin/env python3
"""
Generador de páginas SEO estáticas para 2DTODAY.

Lee eventos.json, lugares.json, carreras.json, publicidad.json,
escapadas.json y rutas-de-comida.json (raíz del proyecto) y genera en dist-seo/:
  - <id-del-evento>/index.html  (URL independiente canónica de CADA evento:
    https://www.2dtoday.com.mx/<id>/, como pidió Alan)
  - eventos/<slug>/index.html (misma página, canonical a /<id>/ para no
    duplicar contenido en Google; el sitemap solo lista /<id>/)
  - hoy/, fin-de-semana/, conciertos/, bazares/, gastronomia/ (hubs;
    gastronomía solo lista rutas pagadas reales o mensaje honesto)
  - lugares/<slug>/index.html (los 114 lugares permanentes)
  - carreras/<id>/index.html, publicidad/<id>/index.html,
    escapadas/<id>/index.html, rutas-de-comida/<id>/index.html
    (para que "Más Detalles" de carreras/anuncios/tours/rutas nunca
    lleve a una página que no existe)
IDs: se sanitizan (sin acentos/espacios); los duplicados se desambiguan
con sufijo de fecha y, si aún chocan, -2, -3. Un id que choque con una
ruta reservada (hoy, perfectday, eventos...) lleva prefijo evento-.
Y en public/:
  - sitemap.xml (todas esas URLs + / y las 6 legales)
  - robots.txt (permite todo y apunta al sitemap)

Cada página es HTML completo y válido: <title>, meta description real
(resumen truncado a 150 caracteres, sin inventar nada), canonical,
Open Graph / Twitter Card, JSON-LD (Event o TouristAttraction) y enlace
"Ver en el mapa" a /?openEvent=<id> o /?openPlace=<id>.

Uso:  python3 scripts/generar-paginas-seo.py
"""

import html
import json
import math
import shutil
import re
import unicodedata
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape as xml_escape

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------
BASE = "https://www.2dtoday.com.mx"
RAIZ = Path(__file__).resolve().parent.parent
RUTA_EVENTOS = RAIZ / "eventos.json"
RUTA_LUGARES = RAIZ / "lugares.json"
RUTA_CARRERAS = RAIZ / "carreras.json"
RUTA_PUBLICIDAD = RAIZ / "publicidad.json"
RUTA_ESCAPADAS = RAIZ / "escapadas.json"
RUTA_RUTAS_COMIDA = RAIZ / "rutas-de-comida.json"
DIR_SALIDA = RAIZ / "dist-seo"
DIR_PUBLIC = RAIZ / "public"
DIR_LEGAL = RAIZ / "legal"

# Día de corte: solo se generan páginas de detalle para eventos de esta
# fecha en adelante. Cambiar aquí cuando se regenere en otra fecha.
FECHA_CORTE = date.today()  # hubs hoy/finde/conciertos desde hoy
MAX_PAGINAS_EVENTOS = 100000  # cada evento de eventos.json tiene su link propio

# Páginas legales (archivos en legal/, servidos tal cual por Vercel).
PAGINAS_LEGALES = [
    "acerca-de",
    "contacto",
    "aviso-de-privacidad",
    "terminos-y-condiciones",
    "aviso-legal",
    "politica-de-cookies",
]

# Paleta 2DTODAY (la misma del sitio).
VERDE = "#1D6A5E"
AMARILLO = "#F5B027"
ROSA = "#E91E63"
AZUL = "#2979FF"
MENTA = "#10B981"
FONDO = "#FDFBF7"
TEXTO = "#18181B"
LOGO_OG = f"{BASE}/logo.png"

MESES_ES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]
DIAS_ES = [
    "lunes", "martes", "miércoles", "jueves",
    "viernes", "sábado", "domingo",
]
# Códigos de día para openingHours de schema.org.
DIAS_SCHEMA = {
    "mon": "Mo", "tue": "Tu", "wed": "We", "thu": "Th",
    "fri": "Fr", "sat": "Sa", "sun": "Su",
}


# ---------------------------------------------------------------------------
# Utilidades de texto
# ---------------------------------------------------------------------------
def limpiar_texto(valor):
    """Decodifica entidades HTML, colapsa espacios y quita caracteres de
    control. Devuelve '' si no hay texto útil. Nunca inventa contenido."""
    if not valor:
        return ""
    texto = html.unescape(str(valor))
    texto = re.sub(r"\s+", " ", texto).strip()
    texto = "".join(c for c in texto if c.isprintable() or c in "\n\t")
    return texto.strip()


def truncar(texto, maximo=150):
    """Trunca a `maximo` caracteres sin cortar una palabra por la mitad
    (salvo que la primera palabra ya exceda el límite)."""
    if len(texto) <= maximo:
        return texto
    corte = texto[:maximo].rsplit(" ", 1)[0]
    return (corte or texto[:maximo]).rstrip() + "…"


def slugify(texto):
    """Convierte un texto en slug URL: minúsculas, sin acentos, guiones."""
    texto = unicodedata.normalize("NFKD", limpiar_texto(texto))
    texto = texto.encode("ascii", "ignore").decode("ascii")
    texto = re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")
    return texto or "evento"


def slug_unico(base, usados):
    """Devuelve un slug único dentro del conjunto `usados` (añade -2, -3…)."""
    slug = base
    n = 2
    while slug in usados:
        slug = f"{base}-{n}"
        n += 1
    usados.add(slug)
    return slug


RESERVADOS = {
    "hoy", "fin-de-semana", "conciertos", "bazares", "perfectday",
    "eventos", "lugares", "api", "legal", "acerca-de", "contacto",
    "aviso-de-privacidad", "terminos-y-condiciones", "aviso-legal",
    "politica-de-cookies", "index", "manifest", "sw", "robots",
    "sitemap", "ads", "carreras", "publicidad", "escapadas",
    "rutas-de-comida", "gastronomia", "cuenta",
}


def sanitizar_id(valor):
    """ID del evento seguro para URL, conservando mayúsculas: sin acentos,
    espacios ni símbolos. D2026.1 -> D2026-1. Reservado -> evento-<id>."""
    texto = unicodedata.normalize("NFKD", str(valor or ""))
    texto = texto.encode("ascii", "ignore").decode("ascii")
    texto = re.sub(r"-{2,}", "-", re.sub(r"[^A-Za-z0-9_-]+", "-", texto)).strip("-") or "evento"
    if texto.lower() in RESERVADOS:
        texto = f"evento-{texto}"
    return texto


def fecha_es(fecha):
    """Fecha en español, p. ej. 'domingo 13 de diciembre de 2026'."""
    return (
        f"{DIAS_ES[fecha.weekday()]} {fecha.day} de "
        f"{MESES_ES[fecha.month - 1]} de {fecha.year}"
    )


def fecha_corta(fecha):
    """Fecha corta en español, p. ej. '13 de diciembre de 2026'."""
    return f"{fecha.day} de {MESES_ES[fecha.month - 1]} de {fecha.year}"


def parse_fecha(valor):
    """Convierte 'YYYY-MM-DD' en date, o None si no es válida."""
    try:
        return date.fromisoformat(str(valor)[:10])
    except (ValueError, TypeError):
        return None


def hora_valida(valor):
    """Hora 'HH:MM' tal cual viene en el JSON, o '' si no es válida."""
    valor = (valor or "").strip()
    return valor if re.fullmatch(r"\d{2}:\d{2}", valor) else ""


def imagen_valida(valor):
    """URL de imagen usable o '': descarta dicts JSON-LD pegados como texto
    y URLs firmadas de Instagram/fbcdn (expiran y dan 403 al enlazarlas)."""
    url = (valor or "").strip()
    if not url.startswith(("http://", "https://")):
        return ""
    if any(x in url for x in ("instagram", "cdninstagram", "fbcdn.net")):
        return ""
    return url


def leer_json(ruta):
    """Lee un JSON de la raíz; [] si no existe o no es lista."""
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return datos if isinstance(datos, list) else []


def secciones_audiencia_accesibilidad(item):
    """Audiencia/accesibilidad publicadas; honesto si no se publicaron."""
    aud = ", ".join(
        {"adults": "Adultos", "teens": "Adolescentes",
         "kids": "Niñas y niños", "bebes": "Bebés"}.get(k, k)
        for k, v in (item.get("audience") or {}).items() if v)
    acc = ", ".join(
        {"wheelchair": "Acceso para silla de ruedas",
         "pet": "Se aceptan mascotas",
         "smokeFree": "Espacio libre de humo"}.get(k, k)
        for k, v in (item.get("accessibility") or {}).items() if v)
    return (f"<h2>Para quién es</h2>\n"
            f"<p>{html.escape(aud or 'Audiencia no publicada por la fuente.')}</p>\n"
            f"<h2>Accesibilidad</h2>\n"
            f"<p>{html.escape(acc or 'Accesibilidad no publicada por la fuente.')}</p>")


AUDIENCIA_ES = {"adults": "Adultos", "teens": "Adolescentes",
                "kids": "Niñas y niños", "bebes": "Bebés"}
ACCESIBILIDAD_ES = {"wheelchair": "Acceso para silla de ruedas",
                    "pet": "Se aceptan mascotas",
                    "smokeFree": "Espacio libre de humo"}


def etiquetas(item, campo, mapa):
    """Lista legible de audiencia/accesibilidad publicada (o [])."""
    valor = item.get(campo)
    if isinstance(valor, list):  # lugares enriquecidos: ya legible
        return [limpiar_texto(v) for v in valor if limpiar_texto(v)]
    return [mapa.get(k, k) for k, v in (valor or {}).items() if v]


def bloque_publicidad():
    """Espacio publicitario SOLO para páginas con contenido editorial.

    AdSense rechazó el sitio por anuncios en pantallas sin contenido del
    editor, y el pub-ID que apareció en el código NO está confirmado como
    de la cuenta de Alan: el script va COMENTADO con marcador TODO-PUB-ID
    y ningún anuncio se activa hasta que Alan confirme su pub-ID.
    Nunca llamar esto en pantallas vacías, login, dashboard ni modales.
    """
    return """<!-- TODO-PUB-ID: al confirmar Alan su pub-ID de AdSense, descomentar
     este script, reemplazar ca-pub-XXXXXXXXXXXXXXXX por el pub-ID confirmado
     y añadir el <ins class="adsbygoogle"> con su data-ad-slot:
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
-->
<aside class="ad-slot" aria-label="Publicidad">
<span class="ad-etiqueta">Publicidad</span>
Espacio publicitario de 2DTODAY
</aside>"""


def coordenadas(item):
    try:
        return float(item.get("latitude")), float(item.get("longitude"))
    except (TypeError, ValueError):
        return None


def distancia_km(a, b):
    ca, cb = coordenadas(a), coordenadas(b)
    if not ca or not cb:
        return None
    lat1, lon1, lat2, lon2 = map(math.radians, (*ca, *cb))
    h = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2)
    return 6371 * 2 * math.asin(math.sqrt(h))


def como_llegar_html(item, mapa_href):
    """Cómo llegar desde datos reales: sede, ciudad y coordenadas."""
    sede = limpiar_texto(item.get("venue_name")) or limpiar_texto(item.get("name"))
    ciudad = limpiar_texto(item.get("venue_city") or item.get("ciudad"))
    texto = limpiar_texto(item.get("como_llegar"))
    if not texto:
        texto = (f"{sede} está en {ciudad or 'Guadalajara'}, Jalisco. "
                 "Abre el pin en el mapa de 2DTODAY para ver la ubicación "
                 "exacta y trazar tu ruta; confirma horario, acceso y "
                 "boletos en la fuente oficial antes de ir.")
    ruta = ""
    coords = coordenadas(item)
    if coords:
        ruta = (f' <a href="https://www.google.com/maps/dir/?api=1'
                f'&destination={coords[0]},{coords[1]}" rel="noopener">'
                "Cómo llegar en tu app de mapas</a>.")
    return (f"<h2>Cómo llegar</h2>\n<p>{html.escape(texto)} "
            f'<a href="{html.escape(mapa_href, quote=True)}">Ver el pin en '
            f"el mapa de 2DTODAY</a>.{ruta}</p>")


def relacionados_html(titulo, tarjetas):
    if not tarjetas:
        return ""
    return (f"<h2>{html.escape(titulo)}</h2>\n"
            f'<div class="relacionados">' + "\n".join(tarjetas) + "</div>\n")


# ---------------------------------------------------------------------------
# Plantilla HTML
# ---------------------------------------------------------------------------
CSS_BASE = f"""
:root {{ color-scheme: light; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: {FONDO}; color: {TEXTO};
  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  line-height: 1.6; }}
a {{ color: {VERDE}; }}
header {{ background: {VERDE}; color: #fff; padding: 14px 20px;
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 22px; }}
header .marca {{ color: #fff; text-decoration: none; font-weight: 800;
  font-size: 1.35rem; letter-spacing: .02em; }}
header .marca span {{ color: {AMARILLO}; }}
header nav {{ display: flex; flex-wrap: wrap; gap: 6px 16px; }}
header nav a {{ color: #fff; text-decoration: none; font-size: .95rem; font-weight: 600; }}
header nav a:hover {{ color: {AMARILLO}; }}
header nav a.destacado {{ background: {ROSA}; border-radius: 999px; padding: 3px 12px; }}
main {{ max-width: 760px; margin: 0 auto; padding: 24px 20px 48px; }}
h1 {{ font-size: 1.7rem; line-height: 1.25; margin: .4em 0; }}
h2 {{ color: {VERDE}; margin-top: 1.6em; }}
.chip {{ display: inline-block; background: {AMARILLO}; color: {TEXTO};
  font-weight: 700; font-size: .8rem; padding: 3px 10px; border-radius: 999px; }}
.card {{ background: #fff; border: 1px solid #eee5d3; border-radius: 14px;
  padding: 16px 18px; margin: 14px 0; }}
.card h3 {{ margin: 0 0 4px; font-size: 1.05rem; }}
.card h3 a {{ text-decoration: none; color: {TEXTO}; }}
.card p {{ margin: 4px 0; }}
.meta {{ color: #57534e; font-size: .92rem; }}
.boton {{ display: inline-block; background: {VERDE}; color: #fff !important;
  font-weight: 700; text-decoration: none; padding: 10px 18px;
  border-radius: 999px; margin-top: 10px; }}
.boton.secundario {{ background: {AMARILLO}; color: {TEXTO} !important; }}
img.portada {{ width: 100%; border-radius: 14px; margin: 12px 0; }}
footer {{ border-top: 1px solid #eee5d3; padding: 20px; text-align: center;
  font-size: .88rem; color: #57534e; }}
footer a {{ margin: 0 8px; }}
dl.datos {{ display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; }}
dl.datos dt {{ font-weight: 700; color: {VERDE}; }}
dl.datos dd {{ margin: 0; }}
.ad-slot {{ border: 1px dashed #d6c9a8; border-radius: 14px; padding: 18px;
  text-align: center; color: #8a7d5c; font-size: .85rem; margin: 22px 0; }}
.ad-slot .ad-etiqueta {{ display: block; text-transform: uppercase;
  letter-spacing: .12em; font-size: .7rem; font-weight: 700; color: {ROSA}; }}
.relacionados {{ display: grid; gap: 4px; }}
"""


def pagina_html(*, titulo, descripcion, canonica, og_tipo="website",
                og_imagen=None, json_ld=None, cuerpo, h1=None, raiz="../../"):
    """Arma una página HTML completa con metadatos SEO y JSON-LD.

    `raiz` es el prefijo relativo desde esta página hasta la raíz de la
    app: dist-seo/<id>/ -> "../../", dist-seo/lugares/<slug>/ -> "../../../",
    dist-seo/hoy/ -> "../../". Los enlaces internos son relativos para que
    funcionen en subruta (Laragon /2d2.0/, GitHub Pages /<repo>/) y en
    Vercel raíz (donde "../../" desde /<id>/ se recorta a "/"). Canonical,
    og:url y JSON-LD siguen absolutos a www.2dtoday.com.mx.
    """
    titulo_limpio = limpiar_texto(titulo)
    descripcion_limpia = truncar(limpiar_texto(descripcion), 150)
    og_imagen = og_imagen or LOGO_OG
    ld = ""
    if json_ld:
        ld = (
            '\n<script type="application/ld+json">\n'
            + json.dumps(json_ld, ensure_ascii=False, indent=2)
            + "\n</script>"
        )
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(titulo_limpio)}</title>
<meta name="description" content="{html.escape(descripcion_limpia, quote=True)}">
<link rel="canonical" href="{html.escape(canonica, quote=True)}">
<meta property="og:type" content="{og_tipo}">
<meta property="og:site_name" content="2DTODAY">
<meta property="og:title" content="{html.escape(titulo_limpio, quote=True)}">
<meta property="og:description" content="{html.escape(descripcion_limpia, quote=True)}">
<meta property="og:url" content="{html.escape(canonica, quote=True)}">
<meta property="og:image" content="{html.escape(og_imagen, quote=True)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(titulo_limpio, quote=True)}">
<meta name="twitter:description" content="{html.escape(descripcion_limpia, quote=True)}">
<meta name="twitter:image" content="{html.escape(og_imagen, quote=True)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">{ld}
<style>{CSS_BASE}</style>
</head>
<body>
<header>
  <a class="marca" href="{raiz}">2D<span>TODAY</span></a>
  <nav>
    <a href="{raiz}dist-seo/hoy/">Hoy</a>
    <a href="{raiz}dist-seo/fin-de-semana/">Fin de semana</a>
    <a href="{raiz}dist-seo/conciertos/">Conciertos</a>
    <a href="{raiz}dist-seo/bazares/">Bazares</a>
    <a class="destacado" href="{raiz}perfectday/">Perfect Day</a>
    <a href="{raiz}dist-seo/gastronomia/">Gastronomía</a>
  </nav>
</header>
<main>
<h1>{html.escape(limpiar_texto(h1 or titulo_limpio))}</h1>
{cuerpo}
</main>
<footer>
  <a href="{raiz}">Mapa de eventos</a>
  <a href="{raiz}legal/acerca-de.html">Acerca de</a>
  <a href="{raiz}legal/contacto.html">Contacto</a>
  <a href="{raiz}legal/aviso-de-privacidad.html">Aviso de privacidad</a>
  <a href="{raiz}legal/terminos-y-condiciones.html">Términos y condiciones</a>
  <a href="{raiz}legal/aviso-legal.html">Aviso legal</a>
  <a href="{raiz}legal/politica-de-cookies.html">Política de cookies</a>
  <a href="{raiz}dist-seo/gastronomia/">Gastronomía</a>
  <p>2DTODAY — Qué hacer hoy en Guadalajara y Jalisco.</p>
</footer>
</body>
</html>
"""


def escribir(ruta_relativa, contenido):
    """Escribe `contenido` en DIR_SALIDA / ruta_relativa (crea carpetas)."""
    destino = DIR_SALIDA / ruta_relativa
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(contenido, encoding="utf-8")
    return destino


def enlace_mapa_evento(evento, raiz="../../"):
    """Enlace al mapa con el evento abierto (relativo a la raíz de la app)."""
    return f"{raiz}?openEvent={quote(str(evento['id']), safe='')}"


def enlace_mapa_lugar(lugar, raiz="../../../"):
    """Enlace al mapa con el lugar abierto (relativo a la raíz de la app)."""
    return f"{raiz}?openPlace={quote(str(lugar['id']), safe='')}"


def tarjeta_evento(evento, slugs_eventos, raiz="../../"):
    """Tarjeta de un evento dentro de una página de listado."""
    nombre = limpiar_texto(evento.get("name"))
    fecha = parse_fecha(evento.get("start_date"))
    fecha_txt = fecha_corta(fecha) if fecha else ""
    hora = hora_valida(evento.get("start_time"))
    hora_txt = f" · {hora}" if hora and hora != "00:00" else ""
    sede = limpiar_texto(evento.get("venue_name"))
    ciudad = limpiar_texto(evento.get("venue_city"))
    donde = " · ".join(p for p in (sede, ciudad) if p)
    resumen = truncar(limpiar_texto(evento.get("summary")), 150)
    slug = slugs_eventos.get(id(evento))
    if slug:
        enlace = f"{raiz}dist-seo/{slug}/"
        titulo_html = f'<a href="{html.escape(enlace)}">{html.escape(nombre)}</a>'
    else:
        enlace = enlace_mapa_evento(evento, raiz)
        titulo_html = html.escape(nombre)
    etiqueta = limpiar_texto(evento.get("categoryLabel")) or "Evento"
    return f"""<article class="card">
<h3>{titulo_html}</h3>
<p><span class="chip">{html.escape(etiqueta)}</span></p>
<p class="meta">{html.escape(fecha_txt)}{html.escape(hora_txt)}{" · " + html.escape(donde) if donde else ""}</p>
<p>{html.escape(resumen)}</p>
<p><a class="boton" href="{html.escape(enlace)}">Ver ficha</a></p>
</article>"""


def tarjeta_lugar(lugar, slug, raiz="../../"):
    """Tarjeta de un lugar dentro de una página de listado."""
    nombre = limpiar_texto(lugar.get("name"))
    ciudad = limpiar_texto(lugar.get("venue_city"))
    resumen = truncar(limpiar_texto(lugar.get("descripcion") or lugar.get("summary")), 150)
    etiqueta = limpiar_texto(lugar.get("categoryLabel")) or "Lugar"
    enlace = f"{raiz}dist-seo/lugares/{slug}/"
    return f"""<article class="card">
<h3><a href="{html.escape(enlace)}">{html.escape(nombre)}</a></h3>
<p><span class="chip">{html.escape(etiqueta)}</span></p>
<p class="meta">{html.escape(ciudad)}</p>
<p>{html.escape(resumen)}</p>
<p><a class="boton" href="{html.escape(enlace)}">Ver ficha</a></p>
</article>"""


# ---------------------------------------------------------------------------
# JSON-LD
# ---------------------------------------------------------------------------
def json_ld_evento(evento, canonica):
    """JSON-LD tipo Event con los datos reales del evento (sin inventar)."""
    fecha = parse_fecha(evento.get("start_date"))
    hora = hora_valida(evento.get("start_time"))
    inicio = fecha.isoformat() if fecha else None
    if inicio and hora and hora != "00:00":
        inicio = f"{inicio}T{hora}:00"
    sede = limpiar_texto(evento.get("venue_name")) or limpiar_texto(evento.get("name"))
    ciudad = limpiar_texto(evento.get("venue_city"))
    ubicacion = {
        "@type": "Place",
        "name": sede,
        "address": {
            "@type": "PostalAddress",
            "addressLocality": ciudad or "Guadalajara",
            "addressRegion": "Jalisco",
            "addressCountry": "MX",
        },
    }
    try:
        lat = float(evento.get("latitude"))
        lon = float(evento.get("longitude"))
        ubicacion["geo"] = {"@type": "GeoCoordinates", "latitude": lat, "longitude": lon}
    except (TypeError, ValueError):
        pass
    datos = {
        "@context": "https://schema.org",
        "@type": "Event",
        "name": limpiar_texto(evento.get("name")),
        "description": truncar(limpiar_texto(evento.get("summary")), 150),
        "url": canonica,
        "eventStatus": "https://schema.org/EventScheduled",
        "location": ubicacion,
    }
    if inicio:
        datos["startDate"] = inicio
    imagen = imagen_valida(evento.get("image_url"))
    if imagen:
        datos["image"] = imagen
    enlace = (evento.get("url") or "").strip()
    if enlace:
        datos["sameAs"] = enlace
    return datos


def json_ld_lugar(lugar, canonica):
    """JSON-LD tipo TouristAttraction con los datos reales del lugar."""
    ciudad = limpiar_texto(lugar.get("venue_city"))
    ubicacion = {
        "@type": "PostalAddress",
        "addressLocality": ciudad or "Guadalajara",
        "addressRegion": "Jalisco",
        "addressCountry": "MX",
    }
    datos = {
        "@context": "https://schema.org",
        "@type": "TouristAttraction",
        "name": limpiar_texto(lugar.get("name")),
        "description": truncar(limpiar_texto(lugar.get("summary")), 150),
        "url": canonica,
        "address": ubicacion,
    }
    try:
        lat = float(lugar.get("latitude"))
        lon = float(lugar.get("longitude"))
        datos["geo"] = {"@type": "GeoCoordinates", "latitude": lat, "longitude": lon}
    except (TypeError, ValueError):
        pass
    imagen = imagen_valida(lugar.get("image_url"))
    if imagen:
        datos["image"] = imagen
    # Horario real, si el lugar lo publica (formato "Mo 09:00-17:00").
    horarios = []
    horas = lugar.get("hours") or {}
    if isinstance(horas, dict):
        for clave, dias in DIAS_SCHEMA.items():
            tramo = horas.get(clave)
            if isinstance(tramo, dict) and tramo.get("open") and tramo.get("close"):
                horarios.append(f"{dias} {tramo['open']}-{tramo['close']}")
    if horarios:
        datos["openingHours"] = horarios
    enlace = (lugar.get("url") or "").strip()
    if enlace:
        datos["sameAs"] = enlace
    return datos


def json_ld_lista(items):
    """JSON-LD ItemList con los enlaces de una página de listado."""
    return {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "numberOfItems": len(items),
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": i + 1,
                "url": url,
                "name": nombre,
            }
            for i, (url, nombre) in enumerate(items)
        ],
    }


# ---------------------------------------------------------------------------
# Generación
# ---------------------------------------------------------------------------
def main():
    # dist-seo/ es salida generada: se limpia para no dejar páginas viejas
    # con canonical duplicada de regeneraciones anteriores.
    if DIR_SALIDA.exists():
        shutil.rmtree(DIR_SALIDA)
    DIR_SALIDA.mkdir(parents=True)
    eventos = json.loads(RUTA_EVENTOS.read_text(encoding="utf-8"))
    lugares = json.loads(RUTA_LUGARES.read_text(encoding="utf-8"))
    carreras = leer_json(RUTA_CARRERAS)
    publicidad = leer_json(RUTA_PUBLICIDAD)
    escapadas = leer_json(RUTA_ESCAPADAS)
    rutas_comida = leer_json(RUTA_RUTAS_COMIDA)

    # Eventos futuros con nombre válido, ordenados por fecha y hora.
    futuros = []
    for evento in eventos:
        fecha = parse_fecha(evento.get("start_date"))
        nombre = limpiar_texto(evento.get("name"))
        if fecha and fecha >= FECHA_CORTE and nombre:
            futuros.append((fecha, hora_valida(evento.get("start_time")), nombre, evento))
    futuros.sort(key=lambda t: (t[0], t[1], t[2]))
    # Cada evento con fecha/nombre válido tiene página propia (también pasados,
    # para que su link compartido no muera); hubs solo usan futuros.
    todos = []
    for evento in eventos:
        fecha = parse_fecha(evento.get("start_date")); nombre = limpiar_texto(evento.get("name"))
        if fecha and nombre: todos.append((fecha, hora_valida(evento.get("start_time")), nombre, evento))
    todos.sort(key=lambda t: (t[0], t[1], t[2]))
    seleccion = [e for _, _, _, e in todos[:MAX_PAGINAS_EVENTOS]]

    # Slugs únicos para las páginas de detalle de eventos (nombre + fecha).
    # Clave: id() del objeto, NO el campo "id" del JSON, porque el JSON trae
    # eventos distintos que comparten el mismo "id" (p. ej. varias funciones
    # del mismo espectáculo); clavear por "id" colapsaría sus páginas.
    # Slug histórico /eventos/<slug>/ (sigue resolviendo, canonical a /<id>/)
    slugs_eventos = {}
    usados_eventos = set()
    for evento in seleccion:
        fecha = parse_fecha(evento.get("start_date"))
        base = slugify(f"{evento.get('name')} {fecha.isoformat()}")
        slugs_eventos[id(evento)] = slug_unico(base, usados_eventos)
    # URL independiente por ID: /<id-sanitizado>/ (canónica).
    # Duplicados (11 ids repetidos en el JSON): el primero en orden
    # fecha/hora/nombre conserva el id; los demás llevan sufijo de fecha.
    url_ids = {}
    usados_ids = set()
    for evento in seleccion:
        fecha = parse_fecha(evento.get("start_date"))
        base = sanitizar_id(evento.get("id"))
        url_id = base
        if url_id in usados_ids:
            url_id = f"{base}-{fecha.isoformat()}"
        n = 2
        while url_id in usados_ids:
            url_id = f"{base}-{fecha.isoformat()}-{n}"
            n += 1
        usados_ids.add(url_id)
        url_ids[id(evento)] = url_id

    # Slugs únicos para lugares (nombre; con sufijo si se repite).
    slugs_lugares = {}
    usados_lugares = set()
    for lugar in lugares:
        nombre = limpiar_texto(lugar.get("name"))
        if not nombre:
            continue
        slugs_lugares[str(lugar.get("id"))] = slug_unico(slugify(nombre), usados_lugares)

    urls_sitemap = [f"{BASE}/"]

    # --- Páginas de detalle de eventos -------------------------------------
    for evento in seleccion:
        slug = slugs_eventos[id(evento)]
        url_id = url_ids[id(evento)]
        ruta = f"{url_id}/"
        canonica = f"{BASE}/{ruta}"
        nombre = limpiar_texto(evento.get("name"))
        fecha = parse_fecha(evento.get("start_date"))
        hora = hora_valida(evento.get("start_time"))
        sede = limpiar_texto(evento.get("venue_name"))
        ciudad = limpiar_texto(evento.get("venue_city"))
        fecha_txt = fecha_corta(fecha) if fecha else ""
        hora_txt = f" a las {hora}" if hora and hora != "00:00" else ""
        titulo = f"{nombre} — {fecha_txt} en {ciudad or 'Guadalajara'} | 2DTODAY"
        descripcion = limpiar_texto(evento.get("summary")) or (
            f"{nombre} el {fecha_txt}"
            + (f" en {sede}" if sede else "")
            + f" ({ciudad or 'Guadalajara'}, Jalisco)."
        )
        etiqueta = limpiar_texto(evento.get("categoryLabel")) or "Evento"
        imagen = imagen_valida(evento.get("image_url"))
        img_html = (
            f'<img class="portada" src="{html.escape(imagen, quote=True)}" '
            f'alt="{html.escape(nombre, quote=True)}">'
            if imagen else ""
        )
        enlace_fuente = (evento.get("url") or "").strip()
        fuente_html = (
            f'<p><a href="{html.escape(enlace_fuente, quote=True)}" rel="noopener">'
            "Más información en la fuente oficial</a></p>"
            if enlace_fuente else ""
        )
        # Contenido editorial propio desde datos reales (qué es, cuándo,
        # dónde, audiencia, accesibilidad, cómo llegar, relacionados).
        # El resumen de la fuente solo se cita si aporta; si es corto, la
        # síntesis de 2DTODAY lo sustituye en vez de copiarlo tal cual.
        resumen = limpiar_texto(evento.get("summary"))
        que_es = (
            f"{nombre} es un plan clasificado en 2DTODAY como {etiqueta} "
            f"en {sede or ciudad or 'Guadalajara'}"
            + (f", {ciudad}" if sede and ciudad else "")
            + f", Jalisco. Se realiza el {fecha_es(fecha) if fecha else fecha_txt}"
            + (f" a las {hora}" if hora and hora != "00:00" else "")
            + ". Esta ficha reúne fecha, sede, audiencia, accesibilidad y "
              "ubicación verificada para que puedas decidir y llegar sin "
              "buscar en varias páginas.")
        cita_fuente = (f"<h2>Lo que publica la fuente</h2>\n"
                       f"<p>{html.escape(resumen)}</p>\n"
                       if len(resumen) >= 80 else "")
        aud = etiquetas(evento, "audience", AUDIENCIA_ES)
        acc = etiquetas(evento, "accessibility", ACCESIBILIDAD_ES)
        precio = limpiar_texto(evento.get("price"))
        antes = (f"Precio publicado: {precio}. " if precio else
                 "El precio no está publicado en esta ficha. ")
        # Relacionados reales: próximos de la misma categoría o sede, y
        # lugares permanentes cercanos (distancia desde coordenadas).
        rel_eventos = [e for fch, _, _, e in futuros
                       if e is not evento and (e.get("category") == evento.get("category")
                                               or (sede and limpiar_texto(e.get("venue_name")) == sede))][:4]
        cercanos = sorted(
            ((distancia_km(evento, l), l) for l in lugares
             if distancia_km(evento, l) is not None and distancia_km(evento, l) <= 3),
            key=lambda t: t[0])[:3]
        rel_html = relacionados_html(
            "También te puede interesar",
            [tarjeta_evento(e, url_ids, "__RAIZ__") for e in rel_eventos]
            + [tarjeta_lugar(l, slugs_lugares[str(l.get("id"))], "__RAIZ__")
               for _, l in cercanos if str(l.get("id")) in slugs_lugares])
        cuerpo = f"""<p><span class="chip">{html.escape(etiqueta)}</span></p>
{img_html}
<h2>Qué es</h2>
<p>{html.escape(que_es)}</p>
{cita_fuente}<h2>Cuándo y dónde</h2>
<dl class="datos">
<dt>Fecha</dt><dd>{html.escape(fecha_txt)}{html.escape(hora_txt)}</dd>
<dt>Lugar</dt><dd>{html.escape(sede or nombre)}</dd>
<dt>Ciudad</dt><dd>{html.escape(ciudad or "Guadalajara")}, Jalisco</dd>
<dt>Categoría</dt><dd>{html.escape(etiqueta)}</dd>
</dl>
<h2>Para quién es</h2>
<p>{html.escape(", ".join(aud) if aud else "Audiencia no publicada por la fuente.")}</p>
<h2>Accesibilidad</h2>
<p>{html.escape(", ".join(acc) if acc else "Accesibilidad no publicada por la fuente.")}</p>
{como_llegar_html(evento, enlace_mapa_evento(evento, "__RAIZ__"))}
<h2>Antes de ir</h2>
<p>{html.escape(antes)}Confirma horario, disponibilidad y boletos en la fuente oficial: los organizadores pueden mover o cancelar funciones y 2DTODAY no vende boletos.</p>
{bloque_publicidad()}
{("<p><span class=\"chip\">Patrocinado</span></p>" if evento.get("is_sponsored") else "")}
<p><a class="boton" href="{html.escape(enlace_mapa_evento(evento, "__RAIZ__"))}">Ver en el mapa</a>
<a class="boton secundario" href="__RAIZ__perfectday/">Armar mi Perfect Day</a></p>
{fuente_html}
{rel_html}<p><a href="__RAIZ__dist-seo/hoy/">Ver qué hacer hoy en Guadalajara</a> · <a href="__RAIZ__dist-seo/fin-de-semana/">Fin de semana</a> · <a href="__RAIZ__dist-seo/conciertos/">Conciertos</a> · <a href="__RAIZ__dist-seo/gastronomia/">Gastronomía</a> · <a href="__RAIZ__">Volver al mapa</a></p>"""
        # Enlaces internos relativos según profundidad: dist-seo/<id>/ está
        # a 2 niveles de la raíz de la app; dist-seo/eventos/<slug>/ a 3.
        # Así funcionan en Laragon/GitHub Pages (subruta) y en Vercel raíz.
        for destino, raiz in ((f"{ruta}index.html", "../../"),
                              (f"eventos/{slug}/index.html", "../../../")):
            escribir(destino, pagina_html(
                titulo=titulo,
                descripcion=descripcion,
                canonica=canonica,
                og_tipo="event",
                og_imagen=imagen or None,
                json_ld=json_ld_evento(evento, canonica),
                cuerpo=cuerpo.replace("__RAIZ__", raiz),
                raiz=raiz,
            ))
        urls_sitemap.append(canonica)

    # --- Páginas de detalle de lugares -------------------------------------
    for lugar in lugares:
        nombre = limpiar_texto(lugar.get("name"))
        if not nombre:
            continue
        slug = slugs_lugares[str(lugar.get("id"))]
        ruta = f"lugares/{slug}/"
        canonica = f"{BASE}/{ruta}"
        ciudad = limpiar_texto(lugar.get("venue_city"))
        etiqueta = limpiar_texto(lugar.get("categoryLabel")) or "Lugar"
        titulo = f"{nombre} — {ciudad or 'Guadalajara'}, Jalisco | 2DTODAY"
        descripcion = limpiar_texto(lugar.get("descripcion") or lugar.get("summary")) or (
            f"{nombre} en {ciudad or 'Guadalajara'}, Jalisco. "
            "Lugar permanente en el mapa de 2DTODAY."
        )
        imagen = imagen_valida(lugar.get("image_url"))
        img_html = (
            f'<img class="portada" src="{html.escape(imagen, quote=True)}" '
            f'alt="{html.escape(nombre, quote=True)}">'
            if imagen else ""
        )
        enlace_fuente = (lugar.get("url") or "").strip()
        fuente_html = (
            f'<p><a href="{html.escape(enlace_fuente, quote=True)}" rel="noopener">'
            "Sitio web oficial</a></p>"
            if enlace_fuente else ""
        )
        # Editorial propio: descripcion enriquecida, horario real si el
        # registro lo trae, audiencia/accesibilidad, cómo llegar y
        # relacionados cercanos. Sin inventar precios ni horarios.
        desc = limpiar_texto(lugar.get("descripcion") or lugar.get("summary"))
        dias = [("mon", "Lunes"), ("tue", "Martes"), ("wed", "Miércoles"),
                ("thu", "Jueves"), ("fri", "Viernes"), ("sat", "Sábado"),
                ("sun", "Domingo")]
        horas = lugar.get("hours") or {}
        filas_horario = "".join(
            f"<dt>{dia}</dt><dd>{html.escape(str(horas[clave]['open']))}–"
            f"{html.escape(str(horas[clave]['close']))}</dd>"
            for clave, dia in dias
            if isinstance(horas.get(clave), dict)
            and horas[clave].get("open") and horas[clave].get("close"))
        horario_html = (f"<h2>Horario publicado</h2>\n<dl class=\"datos\">"
                        f"{filas_horario}</dl>\n" if filas_horario else
                        "<h2>Horario</h2>\n<p>Horario no publicado en esta "
                        "ficha; confírmalo en la fuente oficial.</p>\n")
        aud = etiquetas(lugar, "audiencia", AUDIENCIA_ES) or etiquetas(lugar, "audience", AUDIENCIA_ES)
        acc = etiquetas(lugar, "accesibilidad", ACCESIBILIDAD_ES) or etiquetas(lugar, "accessibility", ACCESIBILIDAD_ES)
        zona = limpiar_texto(lugar.get("zona"))
        rel_eventos = [e for _, _, _, e in futuros
                       if distancia_km(lugar, e) is not None
                       and distancia_km(lugar, e) <= 3][:4]
        rel_lugares = [l for l in lugares if l is not lugar
                       and l.get("category") == lugar.get("category")
                       and str(l.get("id")) in slugs_lugares][:3]
        rel_html = relacionados_html(
            "Cerca de aquí y lugares parecidos",
            [tarjeta_evento(e, url_ids, "../../../") for e in rel_eventos]
            + [tarjeta_lugar(l, slugs_lugares[str(l.get("id"))], "../../../")
               for l in rel_lugares])
        cuerpo = f"""<p><span class="chip">{html.escape(etiqueta)}</span></p>
{img_html}
<h2>Qué es</h2>
<p>{html.escape(desc)}</p>
<p>En 2DTODAY lo incluimos como lugar permanente de {html.escape(ciudad or "Guadalajara")}, Jalisco, para combinarlo con eventos cercanos en tu plan del día o en tu Perfect Day.</p>
<dl class="datos">
<dt>Ciudad</dt><dd>{html.escape(ciudad or "Guadalajara")}, Jalisco</dd>
{("<dt>Zona</dt><dd>" + html.escape(zona) + "</dd>") if zona else ""}
<dt>Categoría</dt><dd>{html.escape(etiqueta)}</dd>
</dl>
{horario_html}<h2>Para quién es</h2>
<p>{html.escape(", ".join(aud) if aud else "Audiencia no publicada por la fuente.")}</p>
<h2>Accesibilidad</h2>
<p>{html.escape(", ".join(acc) if acc else "Accesibilidad no publicada por la fuente.")}</p>
{como_llegar_html(lugar, enlace_mapa_lugar(lugar, "../../../"))}
{bloque_publicidad()}
<p><a class="boton" href="{html.escape(enlace_mapa_lugar(lugar, "../../../"))}">Ver en el mapa</a>
<a class="boton secundario" href="../../../perfectday/">Armar mi Perfect Day</a></p>
{fuente_html}
{rel_html}<p><a href="../../../dist-seo/hoy/">Qué hacer hoy</a> · <a href="../../../dist-seo/gastronomia/">Gastronomía</a> · <a href="../../../">Volver al mapa</a></p>"""
        escribir(
            f"{ruta}index.html",
            pagina_html(
                titulo=titulo,
                descripcion=descripcion,
                canonica=canonica,
                og_tipo="place",
                og_imagen=imagen or None,
                json_ld=json_ld_lugar(lugar, canonica),
                cuerpo=cuerpo,
                raiz="../../../",
            ),
        )
        urls_sitemap.append(canonica)

    # --- Páginas de carreras / publicidad / escapadas / rutas de comida ---
    # "Más Detalles" en la app enlaza aquí: la página debe existir con la
    # información que ya trae el JSON, sin inventar nada.
    def pagina_coleccion(items, prefijo, etiqueta_defecto, tipo_ld):
        generadas = 0
        usados = set()
        ids_por_item = {}
        for item in items:
            nombre = limpiar_texto(item.get("name"))
            if not nombre:
                continue
            base = sanitizar_id(item.get("id"))
            url_id, n = base, 2
            while url_id in usados:
                url_id = f"{base}-{n}"; n += 1
            usados.add(url_id)
            ids_por_item[id(item)] = url_id
            ruta = f"{prefijo}/{url_id}/"
            canonica = f"{BASE}/{ruta}"
            ciudad = limpiar_texto(item.get("venue_city") or item.get("destination_city"))
            sede = limpiar_texto(item.get("venue_name"))
            etiqueta = limpiar_texto(item.get("categoryLabel")) or etiqueta_defecto
            fecha = parse_fecha(item.get("start_date"))
            hora = hora_valida(item.get("start_time"))
            fecha_txt = fecha_corta(fecha) if fecha else ""
            imagen = imagen_valida(item.get("image_url"))
            img_html = (f'<img class="portada" src="{html.escape(imagen, quote=True)}" '
                        f'alt="{html.escape(nombre, quote=True)}">') if imagen else ""
            descripcion = limpiar_texto(item.get("summary") or item.get("description")) or (
                f"{nombre} en {ciudad or 'Guadalajara'}, Jalisco. {etiqueta} en 2DTODAY.")
            datos = [("Categoría", etiqueta)]
            if fecha_txt:
                datos.append(("Fecha", fecha_txt + (f" a las {hora}" if hora and hora != "00:00" else "")))
            if item.get("end_date") or item.get("end_time"):
                fin = parse_fecha(item.get("end_date"))
                datos.append(("Termina", (fecha_corta(fin) if fin else "") +
                              (f" a las {item['end_time']}" if item.get("end_time") else "")))
            if sede:
                datos.append(("Lugar", sede))
            if ciudad:
                datos.append(("Ciudad", ciudad))
            if item.get("start_street") or item.get("end_street"):
                datos.append(("Recorrido", f"De {limpiar_texto(item.get('start_street'))} "
                                           f"a {limpiar_texto(item.get('end_street'))}"))
            if item.get("route_status"):
                datos.append(("Estado del recorrido", limpiar_texto(item.get("route_status"))))
            if item.get("price"):
                datos.append(("Precio", limpiar_texto(item.get("price"))))
            if item.get("contact"):
                datos.append(("Contacto", limpiar_texto(item.get("contact"))))
            if item.get("origin_city") or item.get("destination_city") or item.get("destination_state"):
                datos.append(("Ruta", " → ".join(x for x in (
                    limpiar_texto(item.get("origin_city")),
                    limpiar_texto(item.get("destination_city") or item.get("destination_state"))) if x)))
            if item.get("cuisine") or item.get("tipo"):
                datos.append(("Tipo de comida", limpiar_texto(item.get("cuisine") or item.get("tipo"))))
            dl = "\n".join(f"<dt>{html.escape(k)}</dt><dd>{html.escape(v)}</dd>"
                           for k, v in datos if v)
            extra = ""
            calles = item.get("streets") or []
            if calles:
                filas = "".join(
                    f"<li><b>{html.escape(limpiar_texto(t.get('name')))}</b>: "
                    f"{html.escape(limpiar_texto(t.get('from')))} → "
                    f"{html.escape(limpiar_texto(t.get('to')))}"
                    + (f" · {t['distance_km']} km" if t.get("distance_km") else "")
                    + (f" · cierre {html.escape(str(t.get('closure_start')))}–{html.escape(str(t.get('closure_end')))}"
                       if t.get("closure_start") else "") + "</li>"
                    for t in calles if isinstance(t, dict))
                extra += f"<h2>Recorrido calle por calle</h2>\n<ol>{filas}</ol>\n"
            paradas = item.get("stops") or []
            if paradas:
                filas = "".join(
                    f"<li><b>{html.escape(limpiar_texto(t.get('name')))}</b>"
                    + (" · Patrocinado" if t.get("is_sponsored") else "") + "</li>"
                    for t in paradas if isinstance(t, dict) and t.get("name"))
                extra += f"<h2>Paradas de la ruta</h2>\n<ol>{filas}</ol>\n"
            if item.get("nota"):
                extra += f"<p>{html.escape(limpiar_texto(item.get('nota')))}</p>\n"
            enlace_fuente = (item.get("url") or "").strip()
            fuente_html = (f'<p><a href="{html.escape(enlace_fuente, quote=True)}" rel="noopener">'
                           "Más información en la fuente oficial</a></p>") if enlace_fuente else ""
            patrocinado = ('<p><span class="chip">Patrocinado</span></p>\n'
                           if item.get("is_sponsored") else "")
            que_es = (f"{nombre} forma parte de {etiqueta} en "
                      f"{ciudad or 'Guadalajara'}, Jalisco, dentro del "
                      "directorio de 2DTODAY. Esta ficha reúne los datos "
                      "publicados por su fuente para que puedas ubicarlo "
                      "en el mapa y sumarlo a tu plan.")
            cuerpo = f"""<p><span class="chip">{html.escape(etiqueta)}</span></p>
{patrocinado}{img_html}
<h2>Qué es</h2>
<p>{html.escape(que_es)}</p>
<p>{html.escape(limpiar_texto(item.get("summary") or item.get("descripcion") or item.get("description")))}</p>
<dl class="datos">
{dl}
</dl>
{extra}{secciones_audiencia_accesibilidad(item)}
{como_llegar_html(item, "../../../?openEvent=" + quote(str(item.get('id')), safe=''))}
{bloque_publicidad()}
<p><a class="boton" href="../../../?openEvent={quote(str(item.get('id')), safe='')}">Ver en el mapa</a>
<a class="boton secundario" href="../../../perfectday/">Armar mi Perfect Day</a></p>
{fuente_html}
<p><a href="../../../dist-seo/hoy/">Ver qué hacer hoy en Guadalajara</a> · <a href="../../../dist-seo/conciertos/">Conciertos</a> · <a href="../../../">Volver al mapa</a></p>"""
            json_ld = {"@context": "https://schema.org", "@type": tipo_ld,
                       "name": nombre, "description": truncar(descripcion, 150),
                       "url": canonica}
            if fecha:
                json_ld["startDate"] = fecha.isoformat() + (f"T{hora}:00" if hora and hora != "00:00" else "")
            if imagen:
                json_ld["image"] = imagen
            if sede or ciudad:
                json_ld["location"] = {"@type": "Place", "name": sede or nombre,
                    "address": {"@type": "PostalAddress",
                                "addressLocality": ciudad or "Guadalajara",
                                "addressRegion": "Jalisco", "addressCountry": "MX"}}
            escribir(f"{ruta}index.html", pagina_html(
                titulo=f"{nombre} — {ciudad or 'Guadalajara'}, Jalisco | 2DTODAY",
                descripcion=descripcion, canonica=canonica, og_tipo="website",
                og_imagen=imagen or None, json_ld=json_ld, cuerpo=cuerpo,
                raiz="../../../"))
            urls_sitemap.append(canonica)
            generadas += 1
        return generadas, ids_por_item

    paginas_carreras, _ = pagina_coleccion(carreras, "carreras", "Carrera", "SportsEvent")
    paginas_publicidad, _ = pagina_coleccion(publicidad, "publicidad", "Publicidad", "WebPage")
    paginas_escapadas, _ = pagina_coleccion(escapadas, "escapadas", "Escapada", "TouristTrip")
    paginas_rutas, ids_rutas = pagina_coleccion(rutas_comida, "rutas-de-comida", "Ruta de comida", "ItemList")

    # --- Página /hoy --------------------------------------------------------
    hoy = [e for e in futuros if e[0] == FECHA_CORTE]
    hoy_eventos = [e for _, _, _, e in hoy]
    items_hoy = [
        (f"{BASE}/{url_ids[id(e)]}/", limpiar_texto(e.get("name")))
        for e in hoy_eventos if id(e) in url_ids
    ]
    intro_hoy = (
        "<p>Guadalajara se mueve todos los días: conciertos, teatro, "
        "museos, bazares y planes familiares aparecen y desaparecen en "
        "cuestión de horas. En 2DTODAY reunimos en un solo mapa lo que "
        f"hay hoy, {fecha_es(FECHA_CORTE)}, en Guadalajara y Jalisco, "
        "con sede, hora, audiencia y accesibilidad tal como las publican "
        "sus fuentes, para que armes tu plan sin abrir diez páginas. "
        "Toca una ficha para ver cómo llegar o ábrela directo en el mapa.</p>\n")
    cuerpo_hoy = (
        intro_hoy
        + f"<p class=\"meta\">{len(hoy_eventos)} evento(s) hoy en Guadalajara y Jalisco.</p>\n"
        + ("\n".join(tarjeta_evento(e, url_ids) for e in hoy_eventos)
           if hoy_eventos else
           "<p>Por ahora no hay eventos publicados para hoy en nuestras "
           "fuentes. Revisa el fin de semana o el mapa completo: esta "
           "página se regenera con cada actualización de datos.</p>")
        + (("\n" + bloque_publicidad()) if hoy_eventos else "")
        + "\n<p><a class=\"boton\" href=\"../../\">Ver todos en el mapa</a> "
          "<a class=\"boton secundario\" href=\"../../perfectday/\">Armar mi Perfect Day</a></p>"
    )
    escribir(
        "hoy/index.html",
        pagina_html(
            titulo=f"Qué hacer hoy en Guadalajara — {fecha_es(FECHA_CORTE)} | 2DTODAY",
            descripcion=(
                f"Eventos de hoy, {fecha_es(FECHA_CORTE)}, en Guadalajara y Jalisco: "
                + ", ".join(limpiar_texto(e.get("name")) for e in hoy_eventos[:5])
                + "."
            ),
            canonica=f"{BASE}/hoy/",
            json_ld=json_ld_lista(items_hoy),
            cuerpo=cuerpo_hoy,
        ),
    )
    urls_sitemap.append(f"{BASE}/hoy/")

    # --- Página /fin-de-semana ----------------------------------------------
    # Fin de semana del día de corte: si es sábado o domingo, ese mismo
    # fin de semana; si no, el próximo sábado y domingo. Si el día de corte
    # es domingo, el fin de semana en curso ya está terminando, así que se
    # toma el siguiente y la página lo dice ("próximo fin de semana").
    dias_hasta_sabado = (5 - FECHA_CORTE.weekday()) % 7
    sabado = FECHA_CORTE + timedelta(days=dias_hasta_sabado)
    domingo = sabado + timedelta(days=1)
    es_este_finde = sabado <= FECHA_CORTE + timedelta(days=1)
    etiqueta_finde = "este fin de semana" if es_este_finde else "próximo fin de semana"
    finde = [e for e in eventos
             if parse_fecha(e.get("start_date")) in (sabado, domingo)
             and limpiar_texto(e.get("name"))]
    finde.sort(key=lambda e: (parse_fecha(e.get("start_date")), hora_valida(e.get("start_time"))))
    items_finde = [
        (f"{BASE}/{url_ids[id(e)]}/", limpiar_texto(e.get("name")))
        for e in finde if id(e) in url_ids
    ]
    intro_finde = (
        "<p>El fin de semana es cuando Guadalajara y Jalisco sacan lo "
        "mejor de su agenda: bazares de diseño, conciertos, teatro, "
        "museos y planes para ir en familia, en pareja o con amigos. "
        f"Aquí juntamos lo publicado para {etiqueta_finde} "
        f"({fecha_corta(sabado)} y {fecha_corta(domingo)}), ordenado por "
        "fecha y hora, con enlace a la ficha completa de cada evento "
        "para ver sede, audiencia, accesibilidad y cómo llegar.</p>\n")
    cuerpo_finde = (
        intro_finde
        + f"<p class=\"meta\">{len(finde)} evento(s) {etiqueta_finde} en Guadalajara y Jalisco.</p>\n"
        + ("\n".join(tarjeta_evento(e, url_ids) for e in finde) if finde else
           "<p>Por ahora no hay eventos publicados para este fin de "
           "semana en nuestras fuentes.</p>")
        + (("\n" + bloque_publicidad()) if finde else "")
        + "\n<p><a class=\"boton\" href=\"../../\">Ver todos en el mapa</a> "
          "<a class=\"boton secundario\" href=\"../../perfectday/\">Armar mi Perfect Day</a></p>"
    )
    escribir(
        "fin-de-semana/index.html",
        pagina_html(
            titulo=f"Qué hacer {etiqueta_finde} en Guadalajara — {fecha_corta(sabado)} y {fecha_corta(domingo)} | 2DTODAY",
            descripcion=(
                f"Eventos {etiqueta_finde} ({fecha_corta(sabado)} y {fecha_corta(domingo)}) "
                "en Guadalajara y Jalisco: conciertos, teatro, museos y más."
            ),
            canonica=f"{BASE}/fin-de-semana/",
            json_ld=json_ld_lista(items_finde),
            cuerpo=cuerpo_finde,
        ),
    )
    urls_sitemap.append(f"{BASE}/fin-de-semana/")

    # --- Página /conciertos --------------------------------------------------
    def es_concierto(evento):
        nombre = limpiar_texto(evento.get("name")).lower()
        etiqueta = limpiar_texto(evento.get("categoryLabel"))
        return "conciert" in nombre or etiqueta in ("Concierto", "Música / Concierto")

    conciertos = [e for _, _, _, e in futuros if es_concierto(e)]
    items_conc = [
        (f"{BASE}/{url_ids[id(e)]}/", limpiar_texto(e.get("name")))
        for e in conciertos if id(e) in url_ids
    ]
    intro_conc = (
        "<p>Guadalajara es una de las plazas musicales más activas de "
        "México: arenas, teatros y foros independientes reciben cada "
        "semana giras nacionales e internacionales y talento local. "
        "En esta página reunimos los conciertos próximos publicados en "
        "Guadalajara y Jalisco con fecha, sede y enlace a la fuente "
        "oficial de cada evento, para que no se te pase ninguno y "
        "puedas ubicar el recinto en el mapa antes de comprar.</p>\n")
    cuerpo_conc = (
        intro_conc
        + f"<p class=\"meta\">{len(conciertos)} concierto(s) próximos en Guadalajara y Jalisco.</p>\n"
        + ("\n".join(tarjeta_evento(e, url_ids) for e in conciertos) if conciertos else
           "<p>Por ahora no hay conciertos próximos publicados en nuestras fuentes.</p>")
        + (("\n" + bloque_publicidad()) if conciertos else "")
        + "\n<p><a class=\"boton\" href=\"../../\">Ver todos en el mapa</a></p>"
    )
    escribir(
        "conciertos/index.html",
        pagina_html(
            titulo="Conciertos en Guadalajara y Jalisco | 2DTODAY",
            descripcion=(
                "Conciertos próximos en Guadalajara y Jalisco: "
                + ", ".join(limpiar_texto(e.get("name")) for e in conciertos[:5])
                + "."
            ),
            canonica=f"{BASE}/conciertos/",
            json_ld=json_ld_lista(items_conc),
            cuerpo=cuerpo_conc,
        ),
    )
    urls_sitemap.append(f"{BASE}/conciertos/")

    # --- Página /bazares -----------------------------------------------------
    def es_bazar(evento):
        texto = (
            limpiar_texto(evento.get("name")) + " "
            + limpiar_texto(evento.get("summary")) + " "
            + limpiar_texto(evento.get("categoryLabel"))
        ).lower()
        return "bazar" in texto

    bazares = [e for _, _, _, e in futuros if es_bazar(e)]
    if bazares:
        cuerpo_baz = (
            "<p>Los bazares son el punto de encuentro del diseño, la "
            "comida y los emprendimientos locales en Guadalajara y "
            "Jalisco: mercaditos de temporada, bazares navideños y "
            "ferias de autor que cambian cada fin de semana. Aquí "
            "reunimos los próximos publicados por sus organizadores, "
            "con sede y horario para que planees tu visita.</p>\n"
            f"<p class=\"meta\">{len(bazares)} bazar(es) próximos en "
            "Guadalajara y Jalisco.</p>\n"
            + "\n".join(tarjeta_evento(e, url_ids) for e in bazares)
            + "\n" + bloque_publicidad()
        )
        descripcion_baz = (
            "Bazares próximos en Guadalajara y Jalisco: "
            + ", ".join(limpiar_texto(e.get("name")) for e in bazares[:5])
            + "."
        )
    else:
        cuerpo_baz = (
            "<p>Los bazares son el punto de encuentro del diseño, la "
            "comida y los emprendimientos locales en Guadalajara y "
            "Jalisco: mercaditos de temporada, bazares navideños y "
            "ferias de autor que cambian cada fin de semana.</p>\n"
            "<p>Por ahora no hay bazares publicados para los próximos días "
            "en Guadalajara y Jalisco. Esta página se actualiza cada semana "
            "con los bazares nuevos que publican las fuentes de 2DTODAY.</p>\n"
            "<p><a class=\"boton\" href=\"../../dist-seo/hoy/\">Ver qué hacer hoy</a> "
            "<a class=\"boton secundario\" href=\"../../\">Ver el mapa</a></p>"
        )
        descripcion_baz = (
            "Bazares en Guadalajara y Jalisco: mercaditos, bazares navideños "
            "y bazares de diseño publicados en 2DTODAY."
        )
    escribir(
        "bazares/index.html",
        pagina_html(
            titulo="Bazares en Guadalajara y Jalisco | 2DTODAY",
            descripcion=descripcion_baz,
            canonica=f"{BASE}/bazares/",
            json_ld=json_ld_lista([
                (f"{BASE}/{url_ids[id(e)]}/",
                 limpiar_texto(e.get("name")))
                for e in bazares if id(e) in url_ids
            ]),
            cuerpo=cuerpo_baz,
        ),
    )
    urls_sitemap.append(f"{BASE}/bazares/")

    # --- Página /gastronomia -------------------------------------------------
    # Solo rutas de comida activas de rutas-de-comida.json.
    # Sin rutas activas: mensaje neutro, sin inventar restaurantes.
    rutas_pagadas = [r for r in rutas_comida
                     if r.get("is_sponsored") and limpiar_texto(r.get("name"))]
    intro_gastro = (
        "<p>Guadalajara se conoce también por su mesa: birria, tortas "
        "ahogadas, tacos de barrio y una escena de cafés y restaurantes "
        "que crece en cada colonia. La sección de Gastronomía de 2DTODAY "
        "reúne rutas de comida para que "
        "combines tu plan cultural con dónde comer cerca.</p>\n")
    if rutas_pagadas:
        tarjetas_gastro = []
        for ruta_comida in rutas_pagadas:
            url_id = ids_rutas.get(id(ruta_comida), sanitizar_id(ruta_comida.get("id")))
            nombre_r = limpiar_texto(ruta_comida.get("name"))
            tipo_r = limpiar_texto(ruta_comida.get("cuisine") or ruta_comida.get("tipo"))
            ciudad_r = limpiar_texto(ruta_comida.get("venue_city") or ruta_comida.get("ciudad"))
            resumen_r = truncar(limpiar_texto(
                ruta_comida.get("descripcion") or ruta_comida.get("summary")), 150)
            tarjetas_gastro.append(
                f'<article class="card"><h3><a href="../../dist-seo/rutas-de-comida/{url_id}/">'
                f"{html.escape(nombre_r)}</a></h3>"
                '<p><span class="chip">Patrocinado</span></p>'
                f'<p class="meta">{html.escape(" · ".join(x for x in (tipo_r, ciudad_r) if x))}</p>'
                f"<p>{html.escape(resumen_r)}</p>"
                f'<p><a class="boton" href="../../dist-seo/rutas-de-comida/{url_id}/">Ver ruta</a></p></article>')
        cuerpo_gastro = (
            intro_gastro
            + f"<p class=\"meta\">{len(rutas_pagadas)} ruta(s) de comida en Guadalajara y Jalisco.</p>\n"
            + "\n".join(tarjetas_gastro)
            + "\n" + bloque_publicidad()
            + "\n<p><a class=\"boton\" href=\"../../\">Ver el mapa</a> "
              "<a class=\"boton secundario\" href=\"../../perfectday/\">Armar mi Perfect Day</a></p>")
        descripcion_gastro = ("Rutas de comida en Guadalajara y Jalisco: "
                              + ", ".join(limpiar_texto(r.get("name")) for r in rutas_pagadas[:5]) + ".")
    else:
        cuerpo_gastro = (
            intro_gastro
            + "<p>Por el momento no tenemos restaurantes disponibles. "
              "Mientras tanto, arma tu día con eventos y lugares "
              "de Guadalajara y Jalisco.</p>\n"
            + "<p><a class=\"boton\" href=\"../../dist-seo/hoy/\">Ver qué hacer hoy</a> "
              "<a class=\"boton secundario\" href=\"../../perfectday/\">Armar mi Perfect Day</a></p>")
        descripcion_gastro = ("Gastronomía en Guadalajara y Jalisco: rutas de comida "
                              "de 2DTODAY en Guadalajara y Jalisco.")
    escribir(
        "gastronomia/index.html",
        pagina_html(
            titulo="Gastronomía y rutas de comida en Guadalajara y Jalisco | 2DTODAY",
            descripcion=descripcion_gastro,
            canonica=f"{BASE}/gastronomia/",
            json_ld=json_ld_lista([
                (f"{BASE}/rutas-de-comida/{ids_rutas.get(id(r), sanitizar_id(r.get('id')))}/",
                 limpiar_texto(r.get("name"))) for r in rutas_pagadas]),
            cuerpo=cuerpo_gastro,
        ),
    )
    urls_sitemap.append(f"{BASE}/gastronomia/")

    urls_sitemap.append(f"{BASE}/perfectday/")
    # --- Páginas legales en el sitemap (URL limpia canónica) ----------------
    for legal in PAGINAS_LEGALES:
        urls_sitemap.append(f"{BASE}/{legal}")

    # --- sitemap.xml y robots.txt -------------------------------------------
    urls_sitemap = list(dict.fromkeys(urls_sitemap))
    hoy_iso = FECHA_CORTE.isoformat()
    lineas = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for url in urls_sitemap:
        lineas.append("  <url>")
        lineas.append(f"    <loc>{xml_escape(url)}</loc>")
        lineas.append(f"    <lastmod>{hoy_iso}</lastmod>")
        lineas.append("  </url>")
    lineas.append("</urlset>")
    DIR_PUBLIC.mkdir(parents=True, exist_ok=True)
    (DIR_PUBLIC / "sitemap.xml").write_text("\n".join(lineas) + "\n", encoding="utf-8")
    robots = "User-agent: *\nAllow: /\n" f"Sitemap: {BASE}/sitemap.xml\n"
    (DIR_PUBLIC / "robots.txt").write_text(robots, encoding="utf-8")
    # Raíz del dominio (Vercel output="."): Google/AdSense buscan aquí.
    (RAIZ / "sitemap.xml").write_text("\n".join(lineas) + "\n", encoding="utf-8")
    (RAIZ / "robots.txt").write_text(robots, encoding="utf-8")
    ads = ("# 2DTODAY ads.txt\n"
           "# TODO-PUB-ID: Alan, al confirmar el pub-ID de TU cuenta AdSense,\n"
           "# deja activa solo esta línea (con tu número, sin ca-):\n"
           "# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0\n"
           "# No se activó ningún pub-ID: el que apareció en el código del sitio\n"
           "# no está confirmado como de tu cuenta. Sin la línea activa y\n"
           "# publicada en https://www.2dtoday.com.mx/ads.txt, AdSense no valida.\n")
    (RAIZ / "ads.txt").write_text(ads, encoding="utf-8")
    (DIR_PUBLIC / "ads.txt").write_text(ads, encoding="utf-8")

    # --- Resumen -------------------------------------------------------------
    print(f"Eventos en el JSON: {len(eventos)}")
    print(f"Eventos futuros (>= {FECHA_CORTE}): {len(futuros)}")
    print(f"Páginas de eventos generadas: {len(seleccion)} (canónica /<id>/ + copia /eventos/<slug>/)")
    print(f"Ejemplo URL por id: {BASE}/{url_ids[id(seleccion[0])]}/" if seleccion else "")
    print(f"Páginas de lugares generadas: {len(slugs_lugares)}")
    print(f"Páginas de carreras generadas: {paginas_carreras}")
    print(f"Páginas de publicidad generadas: {paginas_publicidad}")
    print(f"Páginas de escapadas generadas: {paginas_escapadas}")
    print(f"Páginas de rutas de comida generadas: {paginas_rutas}")
    print(f"Eventos hoy ({FECHA_CORTE}): {len(hoy_eventos)}")
    print(f"Eventos fin de semana ({sabado} - {domingo}): {len(finde)}")
    print(f"Conciertos futuros: {len(conciertos)}")
    print(f"Bazares futuros: {len(bazares)}")
    print(f"Rutas de comida pagadas (gastronomía): {len(rutas_pagadas)}")
    print(f"URLs en sitemap.xml: {len(urls_sitemap)}")


if __name__ == "__main__":
    main()
