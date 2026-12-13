#!/usr/bin/env python3
"""
Generador de páginas SEO estáticas para 2DTODAY.

Lee eventos.json y lugares.json (raíz del proyecto) y genera en dist-seo/:
  - hoy/index.html            (eventos del día de corte)
  - fin-de-semana/index.html  (eventos del fin de semana del día de corte)
  - conciertos/index.html     (conciertos futuros)
  - bazares/index.html        (bazares futuros)
  - eventos/<slug>/index.html (máx. 200 eventos con fecha >= FECHA_CORTE)
  - lugares/<slug>/index.html (los 114 lugares permanentes)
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
DIR_SALIDA = RAIZ / "dist-seo"
DIR_PUBLIC = RAIZ / "public"
DIR_LEGAL = RAIZ / "legal"

# Día de corte: solo se generan páginas de detalle para eventos de esta
# fecha en adelante. Cambiar aquí cuando se regenere en otra fecha.
FECHA_CORTE = date(2026, 12, 13)
MAX_PAGINAS_EVENTOS = 200  # límite para no inflar el sitio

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
header {{ background: {VERDE}; color: #fff; padding: 14px 20px; }}
header a {{ color: #fff; text-decoration: none; font-weight: 800; font-size: 1.25rem; }}
header nav a {{ font-size: .95rem; font-weight: 600; margin-left: 18px; }}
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
"""


def pagina_html(*, titulo, descripcion, canonica, og_tipo="website",
                og_imagen=None, json_ld=None, cuerpo, h1=None):
    """Arma una página HTML completa con metadatos SEO y JSON-LD."""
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
  <a href="/">2DTODAY</a>
  <nav>
    <a href="/hoy">Hoy</a>
    <a href="/fin-de-semana">Fin de semana</a>
    <a href="/conciertos">Conciertos</a>
    <a href="/bazares">Bazares</a>
  </nav>
</header>
<main>
<h1>{html.escape(limpiar_texto(h1 or titulo_limpio))}</h1>
{cuerpo}
</main>
<footer>
  <a href="/">Mapa de eventos</a>
  <a href="/legal/acerca-de.html">Acerca de</a>
  <a href="/legal/contacto.html">Contacto</a>
  <a href="/legal/aviso-de-privacidad.html">Aviso de privacidad</a>
  <a href="/legal/terminos-y-condiciones.html">Términos y condiciones</a>
  <a href="/legal/aviso-legal.html">Aviso legal</a>
  <a href="/legal/politica-de-cookies.html">Política de cookies</a>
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


def enlace_mapa_evento(evento):
    """Enlace al mapa con el evento abierto."""
    return f"/?openEvent={quote(str(evento['id']), safe='')}"


def enlace_mapa_lugar(lugar):
    """Enlace al mapa con el lugar abierto."""
    return f"/?openPlace={quote(str(lugar['id']), safe='')}"


def tarjeta_evento(evento, slugs_eventos):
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
        enlace = f"/eventos/{slug}/"
        titulo_html = f'<a href="{html.escape(enlace)}">{html.escape(nombre)}</a>'
    else:
        enlace = enlace_mapa_evento(evento)
        titulo_html = html.escape(nombre)
    etiqueta = limpiar_texto(evento.get("categoryLabel")) or "Evento"
    return f"""<article class="card">
<h3>{titulo_html}</h3>
<p><span class="chip">{html.escape(etiqueta)}</span></p>
<p class="meta">{html.escape(fecha_txt)}{html.escape(hora_txt)}{" · " + html.escape(donde) if donde else ""}</p>
<p>{html.escape(resumen)}</p>
<p><a class="boton" href="{html.escape(enlace)}">Ver en el mapa</a></p>
</article>"""


def tarjeta_lugar(lugar, slug):
    """Tarjeta de un lugar dentro de una página de listado."""
    nombre = limpiar_texto(lugar.get("name"))
    ciudad = limpiar_texto(lugar.get("venue_city"))
    resumen = truncar(limpiar_texto(lugar.get("summary")), 150)
    etiqueta = limpiar_texto(lugar.get("categoryLabel")) or "Lugar"
    enlace = f"/lugares/{slug}/"
    return f"""<article class="card">
<h3><a href="{html.escape(enlace)}">{html.escape(nombre)}</a></h3>
<p><span class="chip">{html.escape(etiqueta)}</span></p>
<p class="meta">{html.escape(ciudad)}</p>
<p>{html.escape(resumen)}</p>
<p><a class="boton" href="{html.escape(enlace)}">Ver en el mapa</a></p>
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
    imagen = (evento.get("image_url") or "").strip()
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
    imagen = (lugar.get("image_url") or "").strip()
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
    eventos = json.loads(RUTA_EVENTOS.read_text(encoding="utf-8"))
    lugares = json.loads(RUTA_LUGARES.read_text(encoding="utf-8"))

    # Eventos futuros con nombre válido, ordenados por fecha y hora.
    futuros = []
    for evento in eventos:
        fecha = parse_fecha(evento.get("start_date"))
        nombre = limpiar_texto(evento.get("name"))
        if fecha and fecha >= FECHA_CORTE and nombre:
            futuros.append((fecha, hora_valida(evento.get("start_time")), nombre, evento))
    futuros.sort(key=lambda t: (t[0], t[1], t[2]))
    seleccion = [e for _, _, _, e in futuros[:MAX_PAGINAS_EVENTOS]]

    # Slugs únicos para las páginas de detalle de eventos (nombre + fecha).
    # Clave: id() del objeto, NO el campo "id" del JSON, porque el JSON trae
    # eventos distintos que comparten el mismo "id" (p. ej. varias funciones
    # del mismo espectáculo); clavear por "id" colapsaría sus páginas.
    slugs_eventos = {}
    usados_eventos = set()
    for evento in seleccion:
        fecha = parse_fecha(evento.get("start_date"))
        base = slugify(f"{evento.get('name')} {fecha.isoformat()}")
        slugs_eventos[id(evento)] = slug_unico(base, usados_eventos)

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
        ruta = f"eventos/{slug}/"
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
        imagen = (evento.get("image_url") or "").strip()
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
        cuerpo = f"""<p><span class="chip">{html.escape(etiqueta)}</span></p>
{img_html}
<p>{html.escape(limpiar_texto(evento.get("summary")))}</p>
<dl class="datos">
<dt>Fecha</dt><dd>{html.escape(fecha_txt)}{html.escape(hora_txt)}</dd>
<dt>Lugar</dt><dd>{html.escape(sede or nombre)}</dd>
<dt>Ciudad</dt><dd>{html.escape(ciudad or "Guadalajara")}</dd>
</dl>
<p><a class="boton" href="{html.escape(enlace_mapa_evento(evento))}">Ver en el mapa</a></p>
{fuente_html}
<p><a href="/hoy">Ver qué hacer hoy en Guadalajara</a> · <a href="/">Volver al mapa</a></p>"""
        escribir(
            f"{ruta}index.html",
            pagina_html(
                titulo=titulo,
                descripcion=descripcion,
                canonica=canonica,
                og_tipo="event",
                og_imagen=imagen or None,
                json_ld=json_ld_evento(evento, canonica),
                cuerpo=cuerpo,
            ),
        )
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
        descripcion = limpiar_texto(lugar.get("summary")) or (
            f"{nombre} en {ciudad or 'Guadalajara'}, Jalisco. "
            "Lugar permanente en el mapa de 2DTODAY."
        )
        imagen = (lugar.get("image_url") or "").strip()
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
        cuerpo = f"""<p><span class="chip">{html.escape(etiqueta)}</span></p>
{img_html}
<p>{html.escape(limpiar_texto(lugar.get("summary")))}</p>
<dl class="datos">
<dt>Ciudad</dt><dd>{html.escape(ciudad or "Guadalajara")}</dd>
<dt>Categoría</dt><dd>{html.escape(etiqueta)}</dd>
</dl>
<p><a class="boton" href="{html.escape(enlace_mapa_lugar(lugar))}">Ver en el mapa</a></p>
{fuente_html}
<p><a href="/">Volver al mapa</a></p>"""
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
            ),
        )
        urls_sitemap.append(canonica)

    # --- Página /hoy --------------------------------------------------------
    hoy = [e for e in futuros if e[0] == FECHA_CORTE]
    hoy_eventos = [e for _, _, _, e in hoy]
    items_hoy = [
        (f"{BASE}/eventos/{slugs_eventos[id(e)]}/", limpiar_texto(e.get("name")))
        for e in hoy_eventos if id(e) in slugs_eventos
    ]
    cuerpo_hoy = (
        f"<p class=\"meta\">{len(hoy_eventos)} evento(s) hoy, "
        f"{fecha_es(FECHA_CORTE)}, en Guadalajara y Jalisco.</p>\n"
        + "\n".join(tarjeta_evento(e, slugs_eventos) for e in hoy_eventos)
        + "\n<p><a class=\"boton\" href=\"/\">Ver todos en el mapa</a></p>"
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
            canonica=f"{BASE}/hoy",
            json_ld=json_ld_lista(items_hoy),
            cuerpo=cuerpo_hoy,
        ),
    )
    urls_sitemap.append(f"{BASE}/hoy")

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
        (f"{BASE}/eventos/{slugs_eventos[id(e)]}/", limpiar_texto(e.get("name")))
        for e in finde if id(e) in slugs_eventos
    ]
    cuerpo_finde = (
        f"<p class=\"meta\">{len(finde)} evento(s) {etiqueta_finde} "
        f"({fecha_corta(sabado)} y {fecha_corta(domingo)}) en Guadalajara y Jalisco.</p>\n"
        + "\n".join(tarjeta_evento(e, slugs_eventos) for e in finde)
        + "\n<p><a class=\"boton\" href=\"/\">Ver todos en el mapa</a></p>"
    )
    escribir(
        "fin-de-semana/index.html",
        pagina_html(
            titulo=f"Qué hacer {etiqueta_finde} en Guadalajara — {fecha_corta(sabado)} y {fecha_corta(domingo)} | 2DTODAY",
            descripcion=(
                f"Eventos {etiqueta_finde} ({fecha_corta(sabado)} y {fecha_corta(domingo)}) "
                "en Guadalajara y Jalisco: conciertos, teatro, museos y más."
            ),
            canonica=f"{BASE}/fin-de-semana",
            json_ld=json_ld_lista(items_finde),
            cuerpo=cuerpo_finde,
        ),
    )
    urls_sitemap.append(f"{BASE}/fin-de-semana")

    # --- Página /conciertos --------------------------------------------------
    def es_concierto(evento):
        nombre = limpiar_texto(evento.get("name")).lower()
        etiqueta = limpiar_texto(evento.get("categoryLabel"))
        return "conciert" in nombre or etiqueta in ("Concierto", "Música / Concierto")

    conciertos = [e for _, _, _, e in futuros if es_concierto(e)]
    items_conc = [
        (f"{BASE}/eventos/{slugs_eventos[id(e)]}/", limpiar_texto(e.get("name")))
        for e in conciertos if id(e) in slugs_eventos
    ]
    cuerpo_conc = (
        f"<p class=\"meta\">{len(conciertos)} concierto(s) próximos en "
        "Guadalajara y Jalisco.</p>\n"
        + "\n".join(tarjeta_evento(e, slugs_eventos) for e in conciertos)
        + "\n<p><a class=\"boton\" href=\"/\">Ver todos en el mapa</a></p>"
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
            canonica=f"{BASE}/conciertos",
            json_ld=json_ld_lista(items_conc),
            cuerpo=cuerpo_conc,
        ),
    )
    urls_sitemap.append(f"{BASE}/conciertos")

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
            f"<p class=\"meta\">{len(bazares)} bazar(es) próximos en "
            "Guadalajara y Jalisco.</p>\n"
            + "\n".join(tarjeta_evento(e, slugs_eventos) for e in bazares)
        )
        descripcion_baz = (
            "Bazares próximos en Guadalajara y Jalisco: "
            + ", ".join(limpiar_texto(e.get("name")) for e in bazares[:5])
            + "."
        )
    else:
        cuerpo_baz = (
            "<p>Por ahora no hay bazares publicados para los próximos días "
            "en Guadalajara y Jalisco. Esta página se actualiza cada semana "
            "con los bazares nuevos que publican las fuentes de 2DTODAY.</p>\n"
            "<p><a class=\"boton\" href=\"/hoy\">Ver qué hacer hoy</a> "
            "<a class=\"boton secundario\" href=\"/\">Ver el mapa</a></p>"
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
            canonica=f"{BASE}/bazares",
            json_ld=json_ld_lista([
                (f"{BASE}/eventos/{slugs_eventos[id(e)]}/",
                 limpiar_texto(e.get("name")))
                for e in bazares if id(e) in slugs_eventos
            ]),
            cuerpo=cuerpo_baz,
        ),
    )
    urls_sitemap.append(f"{BASE}/bazares")

    # --- Páginas legales en el sitemap --------------------------------------
    for legal in PAGINAS_LEGALES:
        urls_sitemap.append(f"{BASE}/legal/{legal}.html")

    # --- sitemap.xml y robots.txt -------------------------------------------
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
    (DIR_PUBLIC / "robots.txt").write_text(
        "User-agent: *\n"
        "Allow: /\n"
        f"Sitemap: {BASE}/sitemap.xml\n",
        encoding="utf-8",
    )

    # --- Resumen -------------------------------------------------------------
    print(f"Eventos en el JSON: {len(eventos)}")
    print(f"Eventos futuros (>= {FECHA_CORTE}): {len(futuros)}")
    print(f"Páginas de eventos generadas: {len(seleccion)}")
    print(f"Páginas de lugares generadas: {len(slugs_lugares)}")
    print(f"Eventos hoy ({FECHA_CORTE}): {len(hoy_eventos)}")
    print(f"Eventos fin de semana ({sabado} - {domingo}): {len(finde)}")
    print(f"Conciertos futuros: {len(conciertos)}")
    print(f"Bazares futuros: {len(bazares)}")
    print(f"URLs en sitemap.xml: {len(urls_sitemap)}")


if __name__ == "__main__":
    main()
