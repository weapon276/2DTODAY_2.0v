#!/usr/bin/env python3
"""Generador SEO v20 de 2DTODAY: OPTIMIZADO Y ESCALABLE.

Ya NO crea una carpeta por evento/lugar (v19: 554 carpetas en raíz).
La ficha de cada id la renderiza una sola función en Vercel
(api/evento.js -> www.2dtoday.com.mx/<id>/) y una sola plantilla en
Laragon/GitHub Pages (evento/?id=<id>), ambas con js/detalle.js.

Este script solo genera:
  - los 4 hubs fijos hoy/, fin-de-semana/, conciertos/, bazares/
    (tarjetas imagen 3 enlazando a ../evento/?id=<id>, que existe en
    cualquier host; el canonical/JSON-LD sigue www.2dtoday.com.mx/<id>/);
  - sitemap.xml (+ public/) listando /<id>/ desde los JSON, sin carpetas;
  - robots.txt y ads.txt (+ public/);
  - y limpia las carpetas generadas por la v19 (marcador del generador).

Agregar 20 mil eventos = editar eventos.json y correr este script para
regenerar sitemap/hubs. Cero carpetas nuevas.
"""
import html
import json
import re
import shutil
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

BASE = "https://www.2dtoday.com.mx"
RAIZ = Path(__file__).resolve().parent.parent
MARCA_GENERADA = "<!-- generado por scripts/generar-paginas-seo.py -->"
CARPETAS_FIJAS = {
    "hoy", "fin-de-semana", "conciertos", "bazares", "perfectday",
    "gastronomia", "legal", "js", "styles", "api", "cloudflare",
    "scripts", "public", "evento", "assets", ".github",
}
COLECCIONES_V19 = ["eventos", "lugares", "carreras", "publicidad",
                   "escapadas", "rutas-de-comida"]
PAGINAS_LEGALES = ["acerca-de", "contacto", "aviso-de-privacidad",
                   "terminos-y-condiciones", "aviso-legal",
                   "politica-de-cookies"]
# "cuenta" sigue reservado aunque Mi cuenta se eliminó (v24): ningún
# evento debe reutilizar esa URL histórica. No hay enlace a cuenta.
RESERVADOS = {
    "hoy", "fin-de-semana", "conciertos", "bazares", "perfectday", "evento",
    "eventos", "lugares", "api", "legal", "acerca-de", "contacto",
    "aviso-de-privacidad", "terminos-y-condiciones", "aviso-legal",
    "politica-de-cookies", "index", "manifest", "sw", "robots", "sitemap",
    "ads", "carreras", "publicidad", "escapadas", "rutas-de-comida", "tour", "tours",
    "gastronomia", "cuenta", "hoteles", "js", "styles", "scripts", "cloudflare",
    "data", "public", "logo", "icon-192", "icon-512", "vercel", "package",
    "server", "iniciar", "readme", "resumen-v2",
}
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado",
        "domingo"]
ICONOS = {
    "monument": "account_balance", "museum": "museum",
    "library": "local_library", "art_gallery": "palette", "park": "park",
    "movie_theater": "movie", "aquarium": "water",
    "amusement_park": "attractions", "stadium": "stadium",
    "dance": "music_note",
    "theatre": "theater_comedy", "bazar": "storefront",
    "carrera": "directions_run", "ruta-de-comida": "restaurant",
    "escapada": "explore", "tour": "tour", "events": "event", "festival": "celebration",
    "church": "church", "zoo": "pets",
}
# v22: Boliches con SVG propio (la ligadura de fuente se veía como texto).
ICONO_BOLICHE_SVG = """<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M2.6 16.2a5.4 5.4 0 1 0 10.8 0 5.4 5.4 0 1 0-10.8 0ZM6.1 13.7a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0ZM9.2 15.2a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0ZM6.9 17.3a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0Z"/><path d="M16.9 2.4c1.8 0 2.9 1.3 2.9 3 0 1.1-.5 1.9-.9 2.7-.4.7-.7 1.4-.7 2.4l.8 5.1c.2 1.6-.9 3-2.5 3h-.2c-1.6 0-2.7-1.4-2.5-3l.8-5.1c0-1-.3-1.7-.7-2.4-.4-.8-.9-1.6-.9-2.7 0-1.7 1.1-3 2.9-3h1Z"/></svg>"""


# v26: colores de categoría espejo de js/categorias.js, para que el
# icono de las tarjetas de hubs sea el MISMO círculo del pin del mapa.
COLORES_CATEGORIA = {
    "all": "#1D6A5E", "events": "#E91E63", "festival": "#F97316",
    "museum": "#114711", "art_gallery": "#ca2c92", "theatre": "#6D28D9",
    "arts_centre": "#EAB308", "library": "#004040", "church": "#8B5CF6",
    "monument": "#2979FF", "park": "#2F9E44", "zoo": "#E91E63",
    "aquarium": "#a1dede", "movie_theater": "#fffaaa",
    "stadium": "#008080", "unidad_deportiva": "#1546A0",
    "amusement_park": "#801459", "bowling_alley": "#228b22",
    "dance": "#f7b2dc", "parade": "#9d6306", "circus": "#cca300",
    "events_venue": "#0891B2", "carreras": "#DC2626",
    "rutas_comida": "#EA580C", "bazar": "#B45309", "tour": "#10B981",
}


def es_color_claro(color):
    """Luminancia relativa > 0.38 = color claro: glifo oscuro (v26)."""
    m = re.fullmatch(r"#?([0-9a-fA-F]{6})", texto(color))
    if not m:
        return False
    n = int(m.group(1), 16)

    def canal(v):
        s = v / 255
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    luminancia = (0.2126 * canal(n >> 16 & 255) +
                  0.7152 * canal(n >> 8 & 255) +
                  0.0722 * canal(n & 255))
    return luminancia > 0.38


def icono_html(categoria, color=None):
    """Icono de categoría v26: mismo círculo del pin del mapa, con
    glifo blanco u oscuro si el color es claro (Cines #fffaaa)."""
    clave = texto(categoria).lower()
    fondo = texto(color) if re.fullmatch(r"#[0-9a-fA-F]{6}", texto(color)) \
        else COLORES_CATEGORIA.get(clave, "#1D6A5E")
    glifo_color = "#18181B" if es_color_claro(fondo) else "#FFFFFF"
    if clave == "bowling_alley":
        glifo = (f'<span class="material-symbols-rounded icono-svg" '
                 f'aria-hidden="true">{ICONO_BOLICHE_SVG}</span>')
    else:
        glifo = (f'<span class="material-symbols-rounded" '
                 f'aria-hidden="true">{ICONOS.get(clave, "event")}</span>')
    return (f'<span class="cat-pin-icono" aria-hidden="true" '
            f'style="background:{fondo};color:{glifo_color}">{glifo}</span>')


HOY = datetime.now(ZoneInfo("America/Mexico_City")).date()


def texto(valor):
    if valor is None:
        return ""
    return re.sub(r"\s+", " ", html.unescape(str(valor))).strip()


def truncar(valor, maximo=150):
    t = texto(valor)
    if len(t) <= maximo:
        return t
    return (t[:maximo].rsplit(" ", 1)[0] or t[:maximo]).rstrip() + "…"


def sanitizar_id(valor):
    t = unicodedata.normalize("NFKD", str(valor or ""))
    t = t.encode("ascii", "ignore").decode("ascii")
    t = re.sub(r"-{2,}", "-", re.sub(r"[^A-Za-z0-9_-]+", "-", t)).strip("-") or "evento"
    return f"evento-{t}" if t.lower() in RESERVADOS else t


def slugify(valor):
    t = unicodedata.normalize("NFKD", texto(valor))
    t = t.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-") or "lugar"


def parse_fecha(valor):
    try:
        return date.fromisoformat(str(valor)[:10])
    except (ValueError, TypeError):
        return None


def fecha_es(fecha):
    return f"{DIAS[fecha.weekday()]} {fecha.day} de {MESES[fecha.month - 1]} de {fecha.year}"


def fecha_corta(fecha):
    return f"{fecha.day} de {MESES[fecha.month - 1]} de {fecha.year}"


def hora_valida(valor):
    h = texto(valor)
    return h if re.fullmatch(r"\d{2}:\d{2}", h) and h != "00:00" else ""


def imagen_valida(valor):
    url = texto(valor)
    if not url.startswith(("http://", "https://")):
        return ""
    if any(x in url for x in ("instagram", "cdninstagram", "fbcdn.net")):
        return ""
    return url


def leer_json(nombre):
    try:
        datos = json.loads((RAIZ / nombre).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return datos if isinstance(datos, list) else []


def construir_indice(datos):
    """Mismo orden/asignación que js/detalle.js construirIndice()."""
    indice, por_objeto, usados = {}, {}, set()

    def registrar(item, tipo, base, sufijo=""):
        if not isinstance(item, dict) or not texto(item.get("name")):
            return
        url_id = base
        if url_id in usados and sufijo:
            url_id = f"{base}-{sufijo}"
        n = 2
        while url_id in usados:
            url_id = f"{base}-{sufijo + '-' if sufijo else ''}{n}"
            n += 1
        usados.add(url_id)
        info = {"item": item, "tipo": tipo, "urlId": url_id}
        indice[url_id] = info
        por_objeto[id(item)] = info

    eventos = datos["eventos"]
    con_fecha = [e for e in eventos if isinstance(e, dict)
                 and texto(e.get("name")) and parse_fecha(e.get("start_date"))]
    con_fecha.sort(key=lambda e: (str(e["start_date"])[:10],
                                  texto(e.get("start_time")), texto(e.get("name"))))
    for e in con_fecha:
        registrar(e, "evento", sanitizar_id(e.get("id")), str(e["start_date"])[:10])
    for e in eventos:
        if isinstance(e, dict) and id(e) not in por_objeto:
            registrar(e, "evento", sanitizar_id(e.get("id")))
    for lugar in datos["lugares"]:
        if isinstance(lugar, dict):
            registrar(lugar, "lugar", slugify(lugar.get("name")))
    for clave, tipo in [("carreras", "carrera"), ("bazares", "bazar"),
                        ("publicidad", "publicidad"),
                        ("escapadas", "escapada"), ("rutasComida", "ruta"),
                        ("tours", "tour")]:
        for item in datos[clave]:
            if isinstance(item, dict):
                registrar(item, tipo, sanitizar_id(item.get("id")))
    return indice, por_objeto


CSS = """
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;background:#FDFBF7;color:#18181B;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.6}
a{color:#1D6A5E}
header{background:#FDFBF7;color:#18181B;padding:10px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;border-bottom:1px solid #eee5d3;position:sticky;top:0;z-index:10}
header .marca{color:#18181B;text-decoration:none;font-weight:800;font-size:1.15rem;display:flex;align-items:center;gap:10px;margin-right:auto}
header .marca img{width:42px;height:42px;border-radius:10px;object-fit:cover}
header .marca small{display:block;font-size:.72rem;font-weight:600;color:#57534e}
header nav{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}
header nav a{color:#18181B;text-decoration:none;font-size:.95rem;font-weight:600}
header nav a:hover{color:#E91E63}
header nav a.destacado{background:#E91E63;color:#fff;border-radius:999px;padding:5px 14px}
main{max-width:1120px;margin:0 auto;padding:24px 20px 48px}
h1{font-size:1.7rem;line-height:1.25;margin:.4em 0}h2{color:#1D6A5E;margin-top:1.6em}
.chip{display:inline-block;background:#F5B027;color:#18181B;font-weight:700;font-size:.8rem;padding:3px 10px;border-radius:999px}
.chip.horario{background:#1D6A5E;color:#fff}.chip.demo{background:#18181B;color:#F5B027}
.icono-cat{font-size:1.05rem;vertical-align:-3px}.icono-svg{display:inline-grid;place-items:center;line-height:0}.icono-svg svg{width:1em;height:1em;display:block;fill:currentColor}
.cat-pin-icono{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;border:2px solid #fff;box-shadow:0 2px 8px rgba(24,24,27,.28);vertical-align:-11px;flex:0 0 auto}.cat-pin-icono .material-symbols-rounded{font-size:19px;line-height:1}.cat-pin-icono .icono-svg{font-size:19px}
.card-media .placeholder .cat-pin-icono{width:56px;height:56px}.card-media .placeholder .cat-pin-icono .material-symbols-rounded{font-size:30px}
.tarjetas{display:grid;gap:18px;margin:18px 0;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.card{background:#fff;border:1px solid #eee5d3;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 2px 10px rgba(24,24,27,.05)}
.card-media{position:relative;aspect-ratio:16/9;background:linear-gradient(135deg,#1D6A5E,#10B981)}
.card-media img{width:100%;height:100%;object-fit:cover;display:block}
.card-media .placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-weight:800;gap:2px}
.card-media .placeholder .material-symbols-rounded{font-size:2.2rem}
.card-media .chip.horario{position:absolute;left:10px;bottom:10px}
.card-cuerpo{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
.card h3{margin:0;font-size:1.05rem;line-height:1.35}.card h3 a{text-decoration:none;color:#18181B}
.card p{margin:0}.card ul.datos-lista{margin:0;padding:0;list-style:none;color:#57534e;font-size:.92rem}
.card .precio{font-weight:800;color:#1D6A5E;margin-top:auto}
.card .ver-mas{font-weight:800;color:#E91E63;text-decoration:none}
.meta{color:#57534e;font-size:.92rem}
.boton{display:inline-block;background:#1D6A5E;color:#fff!important;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:999px;margin-top:10px}
.boton.secundario{background:#F5B027;color:#18181B!important}
footer{border-top:1px solid #eee5d3;padding:20px;text-align:center;font-size:.88rem;color:#57534e}
footer a{margin:0 8px}
.ad-slot,.slot-propio{border:1px dashed #d6c9a8;border-radius:14px;padding:18px;text-align:center;color:#8a7d5c;font-size:.85rem;margin:22px 0}
.ad-slot .ad-etiqueta,.slot-propio .ad-etiqueta{display:block;text-transform:uppercase;letter-spacing:.12em;font-size:.7rem;font-weight:700;color:#E91E63;margin-bottom:6px}
.slot-propio img{max-width:100%;height:auto}
.anunciate{margin:14px 0;padding:12px 16px;border-radius:14px;background:#fff7e6;border:1px solid #F5B027;text-align:center}
.slot-propio .anunciate{border:0;background:transparent;margin:6px 0 0;padding:0}
@media(max-width:560px){header{padding:8px 14px}header nav{gap:4px 12px;font-size:.9rem}main{padding:18px 14px 40px}}
"""


def pagina_hub(titulo, descripcion, canonica, cuerpo, items_ld):
    ld = {"@context": "https://schema.org", "@type": "ItemList",
          "numberOfItems": len(items_ld),
          "itemListElement": [
              {"@type": "ListItem", "position": i + 1, "url": url, "name": nombre}
              for i, (url, nombre) in enumerate(items_ld)]}
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(texto(titulo))}</title>
<meta name="description" content="{html.escape(truncar(descripcion), quote=True)}">
<link rel="canonical" href="{html.escape(canonica, quote=True)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="2DTODAY">
<meta property="og:title" content="{html.escape(texto(titulo), quote=True)}">
<meta property="og:description" content="{html.escape(truncar(descripcion), quote=True)}">
<meta property="og:url" content="{html.escape(canonica, quote=True)}">
<meta property="og:image" content="{BASE}/logo.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(texto(titulo), quote=True)}">
<meta name="twitter:description" content="{html.escape(truncar(descripcion), quote=True)}">
<meta name="twitter:image" content="{BASE}/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" rel="stylesheet">
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=2)}
</script>
<style>{CSS}</style>
</head>
<body>
{MARCA_GENERADA}
<header>
  <a class="marca" href="../"><img src="../logo.png" alt="2DTODAY" width="42" height="42"><span>2DTODAY<small>Eventos en Guadalajara</small></span></a>
  <nav>
    <a href="../hoy/">Hoy</a>
    <a href="../fin-de-semana/">Fin de semana</a>
    <a href="../conciertos/">Conciertos</a>
    <a href="../bazares/">Bazares</a>
    <a class="destacado" href="../perfectday/">Perfect Day</a>
    <a href="../gastronomia/">Gastronomía</a>
  </nav>
</header>
<main>
<h1>{html.escape(texto(titulo))}</h1>
{cuerpo}
</main>
<footer>
  <a href="../">Mapa de eventos</a>
  <a href="../legal/acerca-de.html">Acerca de</a>
  <a href="../legal/contacto.html">Contacto</a>
  <a href="../legal/aviso-de-privacidad.html">Aviso de privacidad</a>
  <a href="../legal/terminos-y-condiciones.html">Términos y condiciones</a>
  <a href="../legal/aviso-legal.html">Aviso legal</a>
  <a href="../legal/politica-de-cookies.html">Política de cookies</a>
  <a href="../gastronomia/">Gastronomía</a>
  <p>2DTODAY — Qué hacer hoy en Guadalajara y Jalisco.</p>
</footer>
</body>
</html>
"""


def etiqueta_precio(item):
    """v27: price 0 o "gratis" = Gratis; monto = $X MXN; "" = sin publicar."""
    precio = item.get("price")
    if precio == 0:
        return "Gratis"
    t = texto(precio).lower()
    if t in ("gratis", "gratuito", "gratuita", "entrada libre", "sin costo", "0"):
        return "Gratis"
    if not t:
        return "Precio sin publicar"
    numero = re.sub(r"[^0-9.,-]", "", t).replace(",", "")
    try:
        valor = float(numero)
    except ValueError:
        return texto(precio)
    return f"${valor:,.0f} MXN" if valor == int(valor) else f"${valor:,.2f} MXN"


def tarjeta(info):
    """Tarjeta imagen 3; enlace a la plantilla única evento/?id=<id>."""
    item = info["item"]
    nombre = texto(item.get("name"))
    enlace = f"../evento/?id={quote(info['urlId'], safe='')}"
    imagen = imagen_valida(item.get("image_url"))
    fecha = parse_fecha(item.get("start_date"))
    chip = " · ".join(x for x in (fecha_corta(fecha) if fecha else "",
                                  hora_valida(item.get("start_time"))) if x)
    if not chip:
        dias = item.get("days") or item.get("dias") or []
        chip = texto(item.get("horario")) or ", ".join(
            texto(d) for d in dias if texto(d))
        if chip and hora_valida(item.get("start_time")):
            chip += " · " + hora_valida(item.get("start_time"))
    media = (f'<img src="{html.escape(imagen, quote=True)}" '
             f'alt="{html.escape(nombre, quote=True)}" loading="lazy" decoding="async">'
             if imagen else
             f'<div class="placeholder">{icono_html(item.get("category"), item.get("color"))}'
             f'<span>2DTODAY</span></div>')
    datos = [x for x in (texto(item.get("venue_name")),
                         texto(item.get("venue_city") or item.get("ciudad")),
                         texto(item.get("categoryLabel") or item.get("categoriaLabel"))) if x]
    if texto(item.get("start_street")) and texto(item.get("end_street")):
        datos.append(f"De {texto(item['start_street'])} a {texto(item['end_street'])}")
    marcas = (('<span class="chip demo">DEMO</span> ' if item.get("demo") else "")
              + ('<span class="chip">Patrocinado</span> ' if item.get("is_sponsored") else ""))
    chip_html = f'<span class="chip horario">{html.escape(chip)}</span>' if chip else ""
    return f"""<article class="card">
<div class="card-media">{media}{chip_html}</div>
<div class="card-cuerpo">
<p>{icono_html(item.get("category"), item.get("color"))} <span class="chip">{html.escape(texto(item.get("categoryLabel") or item.get("categoriaLabel")) or "Evento")}</span> {marcas}</p>
<h3><a href="{html.escape(enlace, quote=True)}">{html.escape(nombre)}</a></h3>
<ul class="datos-lista">{''.join(f'<li>{html.escape(d)}</li>' for d in datos)}</ul>
<p class="precio">{html.escape(etiqueta_precio(item))}</p>
<p><a class="ver-mas" href="{html.escape(enlace, quote=True)}">Ver más →</a></p>
</div>
</article>"""


def bloque_espacio_propio(espacios, slot_id):
    slot = espacios.get(slot_id) or {}
    if slot and not slot.get("activo", True):
        return ""
    formato = texto(slot.get("formato")) or "728x90"
    imagen = imagen_valida(slot.get("imagen"))
    if slot.get("vendido") and imagen:
        img = (f'<img src="{html.escape(imagen, quote=True)}" '
               f'alt="{html.escape(texto(slot.get("titulo") or slot.get("anunciante")), quote=True)}" loading="lazy">')
        enlace = texto(slot.get("url"))
        cuerpo = (f'<a href="{html.escape(enlace, quote=True)}" rel="noopener sponsored">{img}</a>'
                  if enlace.startswith(("http://", "https://")) else img)
        return (f'<aside class="slot-propio" aria-label="Publicidad">'
                f'<span class="ad-etiqueta">Publicidad</span>{cuerpo}</aside>')
    return (f'<aside class="slot-propio" aria-label="Publicidad">'
            f'<span class="ad-etiqueta">Publicidad · {html.escape(formato)}</span>'
            f'{html.escape(texto(slot.get("texto")) or "Espacio publicitario disponible")}<br>'
            f'</aside>')


def bloque_adsense():
    """AdSense solo en hubs con contenido; pub-ID sin confirmar: comentado."""
    return """<!-- TODO-PUB-ID: al confirmar Alan su pub-ID de AdSense, descomentar
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
-->
<aside class="ad-slot" aria-label="Publicidad">
<span class="ad-etiqueta">Publicidad</span>
Espacio publicitario de 2DTODAY
</aside>"""


def limpiar_generadas_v19():
    """Borra las carpetas por id de la v19; jamás una carpeta fija."""
    borradas = 0
    for carpeta in list(RAIZ.iterdir()):
        if not carpeta.is_dir() or carpeta.name in CARPETAS_FIJAS:
            continue
        indice = carpeta / "index.html"
        if indice.exists() and MARCA_GENERADA in indice.read_text(
                encoding="utf-8", errors="ignore"):
            shutil.rmtree(carpeta)
            borradas += 1
    for nombre in COLECCIONES_V19:
        coleccion = RAIZ / nombre
        if not coleccion.is_dir():
            continue
        for sub in list(coleccion.iterdir()):
            indice = sub / "index.html"
            if sub.is_dir() and indice.exists() and MARCA_GENERADA in indice.read_text(
                    encoding="utf-8", errors="ignore"):
                shutil.rmtree(sub)
                borradas += 1
        if coleccion.exists() and not any(coleccion.iterdir()):
            coleccion.rmdir()
    hub_bazares = RAIZ / "bazares"
    if hub_bazares.is_dir():
        for sub in list(hub_bazares.iterdir()):
            indice = sub / "index.html"
            if sub.is_dir() and indice.exists() and MARCA_GENERADA in indice.read_text(
                    encoding="utf-8", errors="ignore"):
                shutil.rmtree(sub)
                borradas += 1
    return borradas


def cuerpo_hub(intro, infos, espacios, vacio):
    tarjetas = [tarjeta(info) for info in infos]
    return (intro
            + bloque_espacio_propio(espacios, "hub-superior")
            + (f'<div class="tarjetas">{"".join(tarjetas)}</div>'
               + bloque_espacio_propio(espacios, "hub-tarjeta")
               if tarjetas else f"<p>{html.escape(vacio)}</p>")
            + (bloque_adsense() if tarjetas else "")
            + '<aside class="anunciate"><strong>¿Tienes un negocio?</strong> '
              '<a href="../legal/contacto.html">Anúnciate con nosotros</a></aside>'
            + '<p><a class="boton" href="../">Ver todos en el mapa</a> '
              '<a class="boton secundario" href="../perfectday/">Armar mi Perfect Day</a></p>')


def main():
    borradas = limpiar_generadas_v19()
    datos = {
        "eventos": leer_json("eventos.json"),
        "lugares": leer_json("lugares.json"),
        "carreras": leer_json("carreras.json"),
        "bazares": leer_json("bazares.json"),
        "publicidad": leer_json("publicidad.json"),
        "escapadas": leer_json("escapadas.json"),
        "tours": leer_json("tour.json"),
        "rutasComida": leer_json("rutas-de-comida.json"),
    }
    try:
        datos_espacios = json.loads(
            (RAIZ / "espacios-publicitarios.json").read_text(encoding="utf-8"))
        espacios = {s["id"]: s for s in datos_espacios.get("slots", []) if s.get("id")}
    except (OSError, ValueError, AttributeError):
        espacios = {}
    indice, por_objeto = construir_indice(datos)
    eventos = [e for e in datos["eventos"] if isinstance(e, dict) and texto(e.get("name"))]
    futuros = [e for e in eventos
               if parse_fecha(e.get("start_date")) and parse_fecha(e["start_date"]) >= HOY]
    futuros.sort(key=lambda e: (parse_fecha(e["start_date"]),
                                hora_valida(e.get("start_time")), texto(e.get("name"))))

    def infos(items):
        return [por_objeto[id(e)] for e in items if id(e) in por_objeto]

    def items_ld(lista_infos):
        return [(f"{BASE}/{info['urlId']}/", texto(info["item"].get("name")))
                for info in lista_infos]

    hoy = infos([e for e in futuros if parse_fecha(e["start_date"]) == HOY])
    (RAIZ / "hoy").mkdir(exist_ok=True)
    (RAIZ / "hoy" / "index.html").write_text(pagina_hub(
        f"Qué hacer hoy en Guadalajara — {fecha_es(HOY)} | 2DTODAY",
        f"Eventos de hoy, {fecha_es(HOY)}, en Guadalajara y Jalisco: "
        + ", ".join(texto(i["item"].get("name")) for i in hoy[:5]) + ".",
        f"{BASE}/hoy/",
        cuerpo_hub(
            f"<p>Guadalajara se mueve todos los días: conciertos, teatro, museos, "
            f"bazares y planes familiares aparecen y desaparecen en cuestión de "
            f"horas. En 2DTODAY reunimos en un solo mapa lo que hay hoy, "
            f"{fecha_es(HOY)}, en Guadalajara y Jalisco, con sede, hora, "
            f"audiencia y accesibilidad tal como las publican sus fuentes.</p>"
            f'<p class="meta">{len(hoy)} evento(s) hoy en Guadalajara y Jalisco.</p>',
            hoy, espacios,
            "Por ahora no hay eventos publicados para hoy en nuestras fuentes. "
            "Revisa el fin de semana o el mapa completo."),
        items_ld(hoy)), encoding="utf-8")

    dias_hasta_sabado = (5 - HOY.weekday()) % 7
    sabado = HOY + timedelta(days=dias_hasta_sabado)
    domingo = sabado + timedelta(days=1)
    etiqueta = "este fin de semana" if sabado <= HOY + timedelta(days=1) else "próximo fin de semana"
    finde = infos([e for e in eventos
                   if parse_fecha(e.get("start_date")) in (sabado, domingo)])
    finde.sort(key=lambda i: (str(i["item"].get("start_date")),
                              hora_valida(i["item"].get("start_time"))))
    (RAIZ / "fin-de-semana").mkdir(exist_ok=True)
    (RAIZ / "fin-de-semana" / "index.html").write_text(pagina_hub(
        f"Qué hacer {etiqueta} en Guadalajara — {fecha_corta(sabado)} y {fecha_corta(domingo)} | 2DTODAY",
        f"Eventos {etiqueta} ({fecha_corta(sabado)} y {fecha_corta(domingo)}) "
        "en Guadalajara y Jalisco: conciertos, teatro, museos y más.",
        f"{BASE}/fin-de-semana/",
        cuerpo_hub(
            f"<p>El fin de semana es cuando Guadalajara y Jalisco sacan lo mejor "
            f"de su agenda: bazares de diseño, conciertos, teatro, museos y "
            f"planes para ir en familia, en pareja o con amigos. Aquí juntamos "
            f"lo publicado para {etiqueta} ({fecha_corta(sabado)} y "
            f"{fecha_corta(domingo)}), ordenado por fecha y hora.</p>"
            f'<p class="meta">{len(finde)} evento(s) {etiqueta} en Guadalajara y Jalisco.</p>',
            finde, espacios,
            "Por ahora no hay eventos publicados para este fin de semana en nuestras fuentes."),
        items_ld(finde)), encoding="utf-8")

    def es_concierto(e):
        return ("conciert" in texto(e.get("name")).lower()
                or texto(e.get("categoryLabel")) in ("Concierto", "Música / Concierto"))

    conciertos = infos([e for e in futuros if es_concierto(e)])
    (RAIZ / "conciertos").mkdir(exist_ok=True)
    (RAIZ / "conciertos" / "index.html").write_text(pagina_hub(
        "Conciertos en Guadalajara y Jalisco | 2DTODAY",
        "Conciertos próximos en Guadalajara y Jalisco: "
        + ", ".join(texto(i["item"].get("name")) for i in conciertos[:5]) + ".",
        f"{BASE}/conciertos/",
        cuerpo_hub(
            "<p>Guadalajara es una de las plazas musicales más activas de México: "
            "arenas, teatros y foros independientes reciben cada semana giras "
            "nacionales e internacionales y talento local. Aquí reunimos los "
            "conciertos próximos publicados en Guadalajara y Jalisco.</p>"
            f'<p class="meta">{len(conciertos)} concierto(s) próximos en Guadalajara y Jalisco.</p>',
            conciertos, espacios,
            "Por ahora no hay conciertos próximos publicados en nuestras fuentes."),
        items_ld(conciertos)), encoding="utf-8")

    def es_bazar(e):
        t = (texto(e.get("name")) + " " + texto(e.get("summary")) + " "
             + texto(e.get("categoryLabel"))).lower()
        return "bazar" in t or "tianguis" in t

    bazares = infos([b for b in datos["bazares"] if isinstance(b, dict)]) \
        + infos([e for e in futuros if es_bazar(e)])
    (RAIZ / "bazares").mkdir(exist_ok=True)
    (RAIZ / "bazares" / "index.html").write_text(pagina_hub(
        "Bazares y tianguis en Guadalajara y Jalisco | 2DTODAY",
        "Bazares y tianguis en Guadalajara y Jalisco, con su zona marcada de "
        "calle a calle en el mapa de 2DTODAY.",
        f"{BASE}/bazares/",
        cuerpo_hub(
            "<p>Bazares de diseño, mercaditos locales y tianguis: aquí juntamos "
            "los publicados en Guadalajara y Jalisco, con la zona que ocupan "
            "de calle a calle para que los ubiques en el mapa.</p>"
            f'<p class="meta">{len(bazares)} bazar(es) y tianguis en Guadalajara y Jalisco.</p>',
            bazares, espacios,
            "Por ahora no hay bazares publicados en nuestras fuentes."),
        items_ld(bazares)), encoding="utf-8")

    urls = [f"{BASE}/"]
    urls += [f"{BASE}/{url_id}/" for url_id in indice]
    urls += [f"{BASE}/hoy/", f"{BASE}/fin-de-semana/", f"{BASE}/conciertos/",
             f"{BASE}/bazares/", f"{BASE}/gastronomia/", f"{BASE}/perfectday/"]
    urls += [f"{BASE}/{pagina}" for pagina in PAGINAS_LEGALES]
    sitemap = ('<?xml version="1.0" encoding="UTF-8"?>\n'
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
               + "".join(f"  <url>\n    <loc>{html.escape(url)}</loc>\n"
                         f"    <lastmod>{HOY.isoformat()}</lastmod>\n  </url>\n"
                         for url in urls)
               + "</urlset>\n")
    robots = f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n"
    ads = ("# 2DTODAY ads.txt\n"
           "# TODO-PUB-ID: Alan, al confirmar el pub-ID de TU cuenta AdSense,\n"
           "# deja activa solo esta línea (con tu número, sin ca-):\n"
           "# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0\n"
           "# No se activó ningún pub-ID: el que apareció en el código del sitio\n"
           "# no está confirmado como de tu cuenta. Sin la línea activa y\n"
           "# publicada en https://www.2dtoday.com.mx/ads.txt, AdSense no valida.\n")
    (RAIZ / "public").mkdir(exist_ok=True)
    for nombre, contenido in [("sitemap.xml", sitemap), ("robots.txt", robots),
                              ("ads.txt", ads)]:
        (RAIZ / nombre).write_text(contenido, encoding="utf-8")
        (RAIZ / "public" / nombre).write_text(contenido, encoding="utf-8")

    print(f"Carpetas generadas v19 borradas: {borradas}")
    print(f"Fichas en índice (sin carpetas): {len(indice)}")
    print(f"Hubs: hoy {len(hoy)}, fin de semana {len(finde)}, "
          f"conciertos {len(conciertos)}, bazares {len(bazares)}")
    print(f"URLs en sitemap.xml: {len(urls)}")
    print("Agregar eventos = editar JSON + correr este script (sitemap/hubs).")


if __name__ == "__main__":
    main()
