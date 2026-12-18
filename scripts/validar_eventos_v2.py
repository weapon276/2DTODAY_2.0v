# -*- coding: utf-8 -*-
"""
Validador de eventos v2 — para 2DTODAY
=======================================
Mejora del validar_eventos.py original. Cambios principales:

v2.1 (2026-12-13, sin tocar el resto del código):
  - SIN LAT/LON: si faltan, son 0 o no numéricas, se recuperan
    entrando al link (JSON-LD location.geo, meta place:, Google
    Maps embebido, JSON suelto, coords en la URL) y, antes y sin
    internet, desde venues conocidos: lugares.json y la propia
    lista (mismo venue en >=2 eventos con las mismas coords).
    Nunca se inventa el centro de la ciudad ni nada parecido.
    Si no se recuperan, van a eventos_sin_coordenadas.json.
  - FUERA DE JALISCO: se omite por completo. Por coords fuera
    de la caja lat 18.85-22.85 / lon -105.75 a -101.45, o por
    venue_city explícitamente fuera (Lima, Madrid, Barcelona,
    San Luis Potosí...). Van a eventos_fuera_jalisco.json.
    Si las coords dicen fuera pero la ciudad es de Jalisco,
    primero se intenta recuperar las coords correctas.

1. EVENTOS SIN FECHA: ya no se quedan ni se borran en silencio.
   - Acepta fechas en casi cualquier formato (ISO, 13/12/2026,
     "13 de diciembre de 2026", "Dec 13, 2026", timestamps...).
   - Si start_date falta, es inválida (ej. 8579-01-33) o es un
     placeholder (2030-01-01, 9999-12-31...), vuelve a entrar al
     link y busca la fecha en: JSON-LD schema.org/Event (lo más
     fiable), <time datetime>, meta tags y texto de la página.
   - Si la recupera y es futura, ACTUALIZA start_date, start_time
     y, si el nombre estaba vacío/genérico/corrupto, también el
     nombre y el venue. Queda registrado en validacion_detalle.json
     con fuente y confianza (alta/media/baja).
   - Si no la recupera, NO se borra sin rastro: va a
     eventos_sin_fecha.json (cuarentena) para revisarlo a mano.

2. DUPLICADOS REALES, SIN FALSOS POSITIVOS:
   - El mismo nombre con DISTINTA FECHA nunca es duplicado
     (ej. "Se Regalan Dudas" 2 dic y 6 dic son 2 funciones).
   - El mismo nombre el mismo día a DISTINTA HORA tampoco
     (2 funciones el mismo día).
   - Duplicado real = mismo nombre normalizado + MISMA fecha
     (+ mismo venue o misma URL canónica o misma hora) o
     nombre casi idéntico (>=92% similitud) + misma fecha/hora.
   - Se queda el registro más completo (con imagen, resumen,
     hora, coordenadas, URL de boletera) y el otro va a
     eventos_duplicados.json con el id del que se conservó.

3. PASADOS / CANCELADOS / YA NO EXISTEN:
   - Fecha pasada -> fuera, salvo evento multi-día con end_date
     vigente (ese se conserva).
   - 404/410, redirección a home/listado/login, "evento
     cancelado / no encontrado / finalizado" en texto o en
     JSON-LD eventStatus=EventCancelled -> fuera.
   - Pospuesto (EventPostponed / "nueva fecha"): intenta
     actualizar la fecha en vez de borrar; si no hay fecha
     nueva, va a cuarentena, no a la basura.
   - "Agotado / sold out" YA NO BORRA: el evento existe,
     solo no hay boletos. Se conserva y se marca agotado.
   - 403/429/5xx/timeout YA NO BORRAN: es bloqueo de bots
     o caída temporal, no que el evento no exista. Se conserva
     y se marca para reintentar en la próxima corrida.

4. OTRAS MEJORAS:
   - Sin dependencia de bs4: solo stdlib + requests (opcional,
     si no está usa urllib). El bot viejo fallaba si bs4 no
     estaba instalado.
   - Caché (cache_validacion.json, 7 días): no vuelve a pedir
     la misma URL en cada corrida, es mucho más rápido y no
     castiga a las boleteras.
   - Backup automático .bak con fecha/hora antes de sobrescribir.
   - --dry-run: reporta sin tocar ningún archivo.
   - --offline: solo fechas + duplicados, sin pedir URLs.
   - Limpia venue_name corrupto (texto de navegación, URLs).
   - Historial con huella nombre|fecha|venue (antes solo id,
     que en el dataset es inestable) para que "nuevos /
     desaparecidos" no mienta.

Uso:
    python validar_eventos_v2.py
    python validar_eventos_v2.py --entrada eventos.json --hoy 2026-12-13
    python validar_eventos_v2.py --actualizar-dataset
    python validar_eventos_v2.py --dry-run
    python validar_eventos_v2.py --offline --dry-run
    python validar_eventos_v2.py --solo-sin-fecha
    python validar_eventos_v2.py --entrada dataset_eventbrite.json --salida dataset_eventbrite.json --workers 8

Genera (junto al archivo de entrada, salvo --dry-run):
    - <salida>                    solo eventos válidos
    - eventos_eliminados.json     lo borrado, con motivo
    - eventos_duplicados.json     duplicados, con id conservado
    - eventos_sin_fecha.json      sin fecha no recuperable
    - eventos_revision.json       sospechosos (confianza baja, 403/5xx...)
    - validacion_detalle.json     veredicto por evento
    - resumen_validacion.txt      resumen para Cintia
    - historial_validaciones.json histórico de corridas
    - cache_validacion.json       caché de URLs
"""

import argparse
import difflib
import html as html_lib
import json
import os
import re
import shutil
import sys
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta
from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse

try:
    import requests
    from requests.adapters import HTTPAdapter
    from urllib3.util.retry import Retry
    _TIENE_REQUESTS = True
except Exception:
    requests = None
    _TIENE_REQUESTS = False

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------
ARCHIVO_ENTRADA = "eventos.json"
ARCHIVO_SALIDA = "eventos.json"
ARCHIVO_DATASET = "dataset_eventbrite.json"
ARCHIVO_RESUMEN = "resumen_validacion.txt"
ARCHIVO_DETALLE = "validacion_detalle.json"
ARCHIVO_HISTORIAL = "historial_validaciones.json"
ARCHIVO_CACHE = "cache_validacion.json"
MAX_HISTORIAL = 60
CACHE_TTL_DIAS = 7
REQUEST_TIMEOUT = 15
PAUSA_ENTRE_EVENTOS = 0.2  # con workers ya no hace falta 0.8s

REDES_SOCIALES = [
    "facebook.com", "fb.com", "fb.me", "m.facebook.com",
    "instagram.com", "instagr.am",
    "tiktok.com", "vm.tiktok.com",
    "twitter.com", "x.com", "threads.net",
    "wa.me", "whatsapp.com", "t.me", "telegram.me",
]
# Dominios de boletera: su URL vale más al elegir qué duplicado conservar
BOLETERAS = ["ticketmaster", "passline", "superboletos", "eticket",
             "ticketnow", "boletia", "eventbrite", "ctxplorer", "ticketopolis"]

CABECERAS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9,en;q=0.8",
}

MESES_ES = {"enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5,
            "junio": 6, "julio": 7, "agosto": 8, "septiembre": 9, "setiembre": 9,
            "octubre": 10, "noviembre": 11, "diciembre": 12,
            "ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6,
            "jul": 7, "ago": 8, "sep": 9, "oct": 10, "nov": 11, "dic": 12}
MESES_EN = {"january": 1, "february": 2, "march": 3, "april": 4, "may": 5,
            "june": 6, "july": 7, "august": 8, "september": 9, "october": 10,
            "november": 11, "december": 12,
            "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7,
            "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12}

# --- Cancelado / finalizado / no existe: SÍ borra ---
FRASES_CANCELADO = [
    r"evento\s+cancelado", r"cancelaci[oó]n\s+del\s+evento",
    r"event\s+(has\s+been\s+)?cancel+ed", r"this\s+event\s+has\s+been\s+cancel",
    r"evento\s+no\s+encontrado", r"evento\s+no\s+disponible",
    r"evento\s+finalizado", r"evento\s+concluido", r"este\s+evento\s+ya\s+(pas[oó]|termin[oó]|finaliz[oó])",
    r"esta\s+p[aá]gina\s+no\s+est[aá]\s+disponible", r"p[aá]gina\s+no\s+encontrada",
    r"page\s+not\s+found", r"event\s+not\s+found", r"event\s+has\s+ended",
    r"this\s+event\s+is\s+over", r"this\s+event\s+has\s+ended",
    r"ya\s+no\s+est[aá]\s+disponible", r"no\s+longer\s+available",
    r"lo\s+sentimos.*evento.*no\s+existe", r"el\s+evento\s+que\s+buscas\s+no\s+existe",
]
FRASES_POSPUESTO = [
    r"evento\s+pospuesto", r"evento\s+reprogramado", r"nueva\s+fecha",
    r"event\s+postponed", r"event\s+rescheduled", r"new\s+date",
    r"se\s+reprograma", r"cambio\s+de\s+fecha",
]
# --- Agotado: NO borra, solo marca ---
FRASES_AGOTADO = [
    r"boletos\s+agotados", r"entradas\s+agotadas", r"evento\s+agotado",
    r"sold\s+out", r"no\s+hay\s+boletos\s+disponibles", r"tickets\s+sold\s+out",
]
RUTAS_REDIRECCION_SOSPECHOSA = [
    r"^/$", r"^/home/?$", r"^/index(\.html)?$", r"^/login", r"^/signin",
    r"^/404", r"^/error", r"^/not-found",
    r"^/eventos/?$", r"^/cartelera/?$", r"^/agenda/?$", r"^/calendario/?$",
    r"^/search", r"^/buscar/?$",
]
# Fechas que son placeholder, no fecha real
FECHAS_PLACEHOLDER = {"2030-01-01", "2030-01-02", "9999-12-31", "0001-01-01", "1970-01-01"}

# --- Jalisco: solo eventos de este estado ---
# Caja que contiene a todo Jalisco (con un poco de margen). Un pin fuera
# de aquí NO es de Jalisco, aunque su venue_city diga otra cosa.
JALISCO_BBOX = {"lat_min": 18.85, "lat_max": 22.85,
                "lon_min": -105.75, "lon_max": -101.45}
# Municipios de Jalisco (normalizados, sin acentos). Sirve para saber que
# una ciudad SÍ es de Jalisco aunque no esté en la caja por error de dato.
MUNICIPIOS_JALISCO = {
    "guadalajara", "zapopan", "tlaquepaque", "san pedro tlaquepaque", "tonala",
    "tlajomulco", "tlajomulco de zuniga", "el salto", "ixtlahuacan de los membrillos",
    "ixtlahuacan del rio", "juanacatlan", "acatlan de juarez", "zapotlanejo",
    "chapala", "ajijic", " jocotepec", "jocotepec", "ixtlahuacan", "puerto vallarta",
    "tequila", "mazamitla", "tapalpa", "sayula", "lagos de moreno", "ciudad guzman",
    "zapopan", "tuxpan", "zapotlan el grande", "ocotlan", "la barca", "atotonilco el alto",
    "arandas", "tepatitlan de morelos", "tepatitlan", "san juan de los lagos",
    "encarnacion de diaz", "jalostotitlan", "yahualica de gonzalez gallo",
    "colotlan", "huejuquilla el alto", "mezquitic", "bolaos", "villa guerrero",
    "talpa de allende", "mascota", "san sebastian del oeste", "cabo corrientes",
    "tomtlan", "la huerta", "cihuatlan", "autlan de navarro", "autlan",
    "el grullo", "el limon", "tonaya", "tuxcacuesco", "cuautitlan de garcia barragan",
    "casimiro castillo", "la manzanilla de la paz", "valle de juarez", "concepcion de buenos aires",
    "zapotiltic", "tuxpan", "tamazula de gordiano", "teocuitatlan de corona",
    "zacoalco de torres", "ameca", "teuchitlan", "et zatlan", "etzatlan", "san marcos",
    "magdalena", "hostotipaquillo", "san cristobal de la barranca", "ahualulco de mercado",
    "tequila", "atonilco", "el arenal", "zapopan", "tlaquepaque",
}
# Ciudades que aparecen en el dataset y que seguro NO son Jalisco.
# Solo se usa esta lista explícita (no "todo lo que no conozco") para no
# borrar por error un pueblito de Jalisco que no esté en MUNICIPIOS_JALISCO.
CIUDADES_FUERA_JALISCO = {
    "lima", "madrid", "barcelona", "london", "londres", "bogota", "new york",
    "nueva york", "san luis potosi", "toluca", "cuautitlan izcalli", "sheffield",
    "hamburg", "hamburgo", "mexico", "ciudad de mexico", "cdmx", "monterrey",
    "puebla", "queretaro", "leon", "morelia", "aguascalientes", "durango",
    "chihuahua", "tijuana", "cancun", "merida", "oaxaca", "veracruz",
    "buenos aires", "santiago", "quito", "caracas", "panama", "san jose",
}
# Venues con coordenadas verificadas en auditorías previas de 2DTODAY
# (2026-11-22) y en la lista de Jacaranto. SOLO estos, no inventados.
VENUES_VERIFICADOS = {
    "auditorio telmex": (20.73356, -103.38118),
    "conjunto santander": (20.73638, -103.38164),
    "conjunto santander de artes escenicas": (20.73638, -103.38164),
    "parque arcos de guadalupe": (20.6634, -103.43105),
    "urban center guadalajara": (20.569419, -103.457584),
    "urban center": (20.569419, -103.457584),
}

_sesion = None
if _TIENE_REQUESTS:
    _sesion = requests.Session()
    _reintentos = Retry(total=1, backoff_factor=1.0,
                        status_forcelist=[429, 500, 502, 503, 504],
                        allowed_methods=["GET", "HEAD"])
    _sesion.mount("https://", HTTPAdapter(max_retries=_reintentos))
    _sesion.mount("http://", HTTPAdapter(max_retries=_reintentos))
    _sesion.headers.update(CABECERAS)


# ---------------------------------------------------------------------------
# Normalización
# ---------------------------------------------------------------------------
def quitar_acentos(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s or "")
                   if not unicodedata.combining(c))


def normalizar_texto(s: str) -> str:
    s = quitar_acentos(str(s or "")).lower().strip()
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


PALABRAS_RUIDO_NOMBRE = {
    "concierto", "en", "vivo", "live", "presenta", "presentan", "tour",
    "gira", "show", "espectaculo", "obra", "de", "la", "el", "los", "las",
    "guadalajara", "zapopan", "gdl", "2026", "2027",
}


def nombre_para_comparar(nombre: str) -> str:
    """Nombre sin palabras genéricas, para comparar duplicados."""
    palabras = [p for p in normalizar_texto(nombre).split()
                if p not in PALABRAS_RUIDO_NOMBRE]
    return " ".join(palabras) or normalizar_texto(nombre)


def normalizar_venue(s: str) -> str:
    return normalizar_texto(s)


def es_nombre_generico_o_corrupto(nombre: str) -> bool:
    n = (nombre or "").strip()
    if not n or len(n) < 3:
        return True
    bajo = n.lower()
    if bajo in ("evento", "sin nombre", "sin titulo", "untitled", "event", "tbd"):
        return True
    # Texto de navegación / URL metido en el nombre (bug conocido del dataset)
    if "http" in bajo or "inicio" in bajo and "menu" in bajo:
        return True
    if len(n) > 120 and ("inicio" in bajo or "buscar" in bajo):
        return True
    return False


def es_venue_corrupto(venue: str) -> bool:
    v = (venue or "").strip()
    if not v:
        return True
    bajo = v.lower()
    if "http" in bajo or len(v) > 120:
        return True
    if any(p in bajo for p in ["inicio", "menú", "menu", "buscar", "iniciar sesión",
                               "navegación", "saltar al contenido"]):
        return True
    return False


def es_red_social(url: str) -> bool:
    if not url:
        return False
    host = urlparse(url).netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    return any(host == rs or host.endswith("." + rs) for rs in REDES_SOCIALES)


def canonical_url(url: str) -> str:
    """URL sin tracking, sin slash final, host en minúsculas."""
    if not url:
        return ""
    try:
        u = urlparse(url.strip())
        host = u.netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        qs = [(k, v) for k, v in parse_qsl(u.query, keep_blank_values=True)
              if not k.lower().startswith("utm_")
              and k.lower() not in ("fbclid", "gclid", "igshid", "mc_cid")]
        path = u.path.rstrip("/") or "/"
        return urlunparse((u.scheme.lower() or "https", host, path, "", urlencode(qs), ""))
    except Exception:
        return url.strip().lower().rstrip("/")


# ---------------------------------------------------------------------------
# Fechas: parseo flexible
# ---------------------------------------------------------------------------
def parsear_fecha_flexible(valor, hoy: date = None):
    """Acepta ISO, DD/MM/YYYY, '13 de diciembre de 2026', 'Dec 13, 2026',
    timestamps (s o ms) y datetime ISO con hora. Devuelve date o None."""
    if valor is None:
        return None
    if isinstance(valor, (int, float)) and valor > 1_000_000_000:
        try:
            ts = valor / 1000 if valor > 10_000_000_000 else valor
            return datetime.fromtimestamp(ts).date()
        except Exception:
            return None
    s = str(valor).strip()
    if not s:
        return None
    # ISO / datetime ISO
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$", s)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return None
    # DD/MM/YYYY o DD-MM-YYYY (formato mexicano)
    m = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$", s)
    if m:
        try:
            return date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except ValueError:
            return None
    # "13 de diciembre de 2026" / "13 dic 2026" / "13 diciembre"
    m = re.search(r"(\d{1,2})\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?",
                  s.lower())
    if m:
        mes = MESES_ES.get(m.group(2))
        if mes:
            anio = int(m.group(3)) if m.group(3) else (hoy.year if hoy else date.today().year)
            try:
                f = date(anio, mes, int(m.group(1)))
                # Sin año y ya pasó este año -> probablemente el año que viene
                if not m.group(3) and hoy and f < hoy:
                    f = date(anio + 1, mes, int(m.group(1)))
                return f
            except ValueError:
                return None
    # "December 13, 2026" / "Dec 13 2026"
    m = re.search(r"([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})", s.lower())
    if m and m.group(1) in MESES_EN:
        try:
            return date(int(m.group(3)), MESES_EN[m.group(1)], int(m.group(2)))
        except ValueError:
            return None
    # "2026/12/13"
    m = re.match(r"^(\d{4})/(\d{1,2})/(\d{1,2})$", s)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return None
    return None


def parsear_hora(valor):
    if not valor:
        return ""
    s = str(valor).strip()
    m = re.match(r"^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$", s, re.I)
    if not m:
        m = re.search(r"(\d{1,2}):(\d{2})", s)
        if not m:
            return ""
        return f"{int(m.group(1)):02d}:{int(m.group(2)):02d}"
    h, mi = int(m.group(1)), int(m.group(2))
    if m.group(3):
        ap = m.group(3).lower().replace(".", "")
        if ap == "pm" and h < 12:
            h += 12
        if ap == "am" and h == 12:
            h = 0
    if 0 <= h <= 23 and 0 <= mi <= 59:
        return f"{h:02d}:{mi:02d}"
    return ""


def es_fecha_placeholder(fecha_str: str) -> bool:
    if not fecha_str:
        return True
    f = parsear_fecha_flexible(fecha_str)
    if f is None:
        return True
    if fecha_str.strip()[:10] in FECHAS_PLACEHOLDER:
        return True
    if f.year >= 2031 or f.year < 2020:  # 8579-01-33 cae aquí (inválida -> None)
        return True
    return False


def extraer_fecha_de_url(url: str):
    """Fecha dentro del slug: /2026/12/13/, ...-2026-12-13, etc."""
    if not url:
        return None
    m = re.search(r"/(\d{4})/(\d{1,2})/(\d{1,2})/", url)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            pass
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", url)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            pass
    return None


# ---------------------------------------------------------------------------
# Extracción de fecha/nombre desde HTML (sin bs4: regex + JSON-LD)
# ---------------------------------------------------------------------------
def _buscar_json_ld_eventos(obj, out):
    if isinstance(obj, dict):
        tipo = obj.get("@type") or obj.get("type")
        tipos = [tipo] if isinstance(tipo, str) else (tipo or [])
        if any(t == "Event" for t in tipos):
            out.append(obj)
        for v in obj.values():
            _buscar_json_ld_eventos(v, out)
    elif isinstance(obj, list):
        for v in obj:
            _buscar_json_ld_eventos(v, out)


def extraer_json_ld(html: str):
    eventos = []
    for m in re.finditer(
            r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
            html, re.I | re.S):
        try:
            data = json.loads(html_lib.unescape(m.group(1).strip()))
            _buscar_json_ld_eventos(data, eventos)
        except Exception:
            continue
    return eventos


def extraer_de_html(html: str, url: str = "", hoy: date = None):
    """Devuelve dict con start_date, start_time, name, venue,
    event_status y confianza ('alta'/'media'/'baja'/'' ).
    Además latitude/longitude cuando la página los trae."""
    res = {"start_date": "", "start_time": "", "name": "",
           "venue": "", "event_status": "", "confianza": "",
           "latitude": "", "longitude": "", "coord_fuente": ""}
    if not html:
        # Sin HTML, al menos intentar sacar coords de la propia URL
        latlon = extraer_coordenadas_de_url(url)
        if latlon:
            res["latitude"], res["longitude"] = str(latlon[0]), str(latlon[1])
            res["coord_fuente"] = "url"
        return res
    texto_plano = re.sub(r"<[^>]+>", " ", html)
    texto_plano = html_lib.unescape(re.sub(r"\s+", " ", texto_plano))

    # 1) JSON-LD: lo más fiable
    for ev in extraer_json_ld(html):
        sd = ev.get("startDate") or ev.get("start_date") or ""
        f = parsear_fecha_flexible(str(sd)[:10] if sd else "", hoy)
        if f:
            res["start_date"] = f.isoformat()
            res["confianza"] = "alta"
            hora = parsear_hora(str(sd)[11:16] if len(str(sd)) > 11 else "")
            if hora:
                res["start_time"] = hora
        if ev.get("name"):
            res["name"] = str(ev.get("name")).strip()
        loc = ev.get("location")
        if isinstance(loc, dict) and loc.get("name"):
            res["venue"] = str(loc["name"]).strip()
        elif isinstance(loc, str):
            res["venue"] = loc.strip()
        # Geo en JSON-LD: location.geo.latitude/longitude
        geo = loc.get("geo") if isinstance(loc, dict) else None
        if isinstance(geo, dict):
            latlon = _coords_desde_dict(geo)
            if latlon:
                res["latitude"], res["longitude"] = str(latlon[0]), str(latlon[1])
                res["coord_fuente"] = "json-ld"
        elif isinstance(geo, list) and len(geo) >= 2:
            try:
                latlon = (float(geo[0]), float(geo[1]))
                if coords_validas(*latlon):
                    res["latitude"], res["longitude"] = str(latlon[0]), str(latlon[1])
                    res["coord_fuente"] = "json-ld"
            except Exception:
                pass
        st = str(ev.get("eventStatus") or "")
        if st:
            res["event_status"] = st.split("/")[-1]  # .../EventCancelled
        if res["start_date"] and res.get("latitude"):
            return res
        if res["start_date"]:
            # Fecha ya encontrada, pero seguir buscando coords abajo
            # (no return todavía si faltan coords)
            if not res.get("latitude"):
                latlon = extraer_coordenadas_de_html(html, url)
                if latlon:
                    res["latitude"], res["longitude"] = str(latlon[0]), str(latlon[1])
                    res["coord_fuente"] = latlon[2]
            return res

    # 2) <time datetime="2026-12-20T21:00">
    for m in re.finditer(r'<time[^>]*datetime=["\']([^"\']+)["\']', html, re.I):
        f = parsear_fecha_flexible(m.group(1)[:10], hoy)
        if f:
            res["start_date"] = f.isoformat()
            res["start_time"] = parsear_hora(m.group(1)[11:16]) or res["start_time"]
            res["confianza"] = "alta"
            break

    # 3) meta tags de evento
    if not res["start_date"]:
        for pat in [r'property=["\']event:start_time["\'][^>]*content=["\']([^"\']+)',
                    r'property=["\']article:published_time["\'][^>]*content=["\']([^"\']+)',
                    r'name=["\']event:start_time["\'][^>]*content=["\']([^"\']+)']:
            m = re.search(pat, html, re.I)
            if m:
                f = parsear_fecha_flexible(m.group(1)[:10], hoy)
                if f:
                    res["start_date"] = f.isoformat()
                    res["confianza"] = "media"
                    break

    # 4) Texto visible: "13 de diciembre de 2026", "20/12/2026", "Dec 20, 2026"
    if not res["start_date"]:
        patrones = [
            r"(\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4})",
            r"(\d{1,2}/\d{1,2}/\d{4})",
            r"((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})",
        ]
        for pat in patrones:
            m = re.search(pat, texto_plano, re.I)
            if m:
                f = parsear_fecha_flexible(m.group(1), hoy)
                if f:
                    res["start_date"] = f.isoformat()
                    res["confianza"] = "media"
                    break

    # Nombre desde <title> / og:title si hace falta (solo se usará si el actual es malo)
    if not res["name"]:
        m = re.search(r'property=["\']og:title["\'][^>]*content=["\']([^"\']+)', html, re.I)
        if m:
            res["name"] = html_lib.unescape(m.group(1)).strip()

    # eventStatus en texto JSON suelto
    if "EventCancelled" in html:
        res["event_status"] = "EventCancelled"
    elif "EventPostponed" in html:
        res["event_status"] = "EventPostponed"

    # Hora en texto cerca de la fecha
    if res["start_date"] and not res["start_time"]:
        m = re.search(r"(\d{1,2}:\d{2})\s*(?:h|hrs|pm|am)?", texto_plano, re.I)
        if m:
            res["start_time"] = parsear_hora(m.group(1))
    # Coordenadas (si aún faltan): meta place:, Google Maps, JSON suelto
    if not res.get("latitude"):
        latlon = extraer_coordenadas_de_html(html, url)
        if latlon:
            res["latitude"], res["longitude"] = str(latlon[0]), str(latlon[1])
            res["coord_fuente"] = latlon[2]
    return res


def contiene_frase(texto: str, patrones) -> str:
    t = (texto or "").lower()
    for pat in patrones:
        m = re.search(pat, t)
        if m:
            return m.group(0)
    return ""


def es_redireccion_sospechosa(url_original: str, url_final: str) -> bool:
    if not url_final or url_final == url_original:
        return False
    o, f = urlparse(url_original), urlparse(url_final)
    if o.netloc.lower() != f.netloc.lower():
        return True
    ruta = f.path.lower()
    return any(re.search(p, ruta) for p in RUTAS_REDIRECCION_SOSPECHOSA)


# ---------------------------------------------------------------------------
# Coordenadas y Jalisco (nuevo en v2.1, resto del código intacto)
# ---------------------------------------------------------------------------
def parsear_coordenada(valor):
    try:
        v = float(str(valor).strip().replace(",", "."))
    except Exception:
        return None
    if v == 0:
        return None
    return v


def coords_validas(lat, lon) -> bool:
    try:
        lat, lon = float(lat), float(lon)
    except Exception:
        return False
    return -90 <= lat <= 90 and -180 <= lon <= 180 and not (lat == 0 and lon == 0)


def coords_en_jalisco(lat, lon) -> bool:
    if not coords_validas(lat, lon):
        return False
    return (JALISCO_BBOX["lat_min"] <= float(lat) <= JALISCO_BBOX["lat_max"]
            and JALISCO_BBOX["lon_min"] <= float(lon) <= JALISCO_BBOX["lon_max"])


def coords_del_evento(ev: dict):
    """(lat, lon) o (None, None) si faltan / son 0 / no numéricas."""
    lat = parsear_coordenada(ev.get("latitude"))
    lon = parsear_coordenada(ev.get("longitude"))
    if lat is None or lon is None or not coords_validas(lat, lon):
        return None, None
    return lat, lon


def ciudad_fuera_de_jalisco(ev: dict) -> bool:
    ciudad = normalizar_texto(ev.get("venue_city", ""))
    # "Lima, Perú" -> primer trozo
    ciudad = ciudad.split(",")[0].strip()
    return ciudad in CIUDADES_FUERA_JALISCO


def ciudad_es_jalisco(ev: dict) -> bool:
    ciudad = normalizar_texto(ev.get("venue_city", "")).split(",")[0].strip()
    return ciudad in MUNICIPIOS_JALISCO


def _coords_desde_dict(d: dict):
    """latitude/longitude, lat/lng o coordinates [lon, lat] / [lat, lon]."""
    if not isinstance(d, dict):
        return None
    lat = d.get("latitude", d.get("lat"))
    lon = d.get("longitude", d.get("lng", d.get("lon")))
    if lat is not None and lon is not None:
        try:
            lat, lon = float(lat), float(lon)
            return (lat, lon) if coords_validas(lat, lon) else None
        except Exception:
            return None
    coords = d.get("coordinates")
    if isinstance(coords, (list, tuple)) and len(coords) >= 2:
        try:
            # GeoJSON es [lon, lat]; probar ambas y quedarse la válida en Jalisco
            lon, lat = float(coords[0]), float(coords[1])
            if coords_validas(lat, lon):
                return (lat, lon)
            lat, lon = float(coords[0]), float(coords[1])
            if coords_validas(lat, lon):
                return (lat, lon)
        except Exception:
            pass
    return None


def extraer_coordenadas_de_url(url: str):
    """Coords dentro de la propia URL: Google Maps /@lat,lon, ?q=lat,lon, ll=."""
    if not url:
        return None
    for pat in [r"/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)",
                r"[?&](?:q|ll|center|destination)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)",
                r"maps\?[^ ]*(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)"]:
        m = re.search(pat, url)
        if m:
            try:
                lat, lon = float(m.group(1)), float(m.group(2))
                if coords_validas(lat, lon):
                    return (lat, lon, "url")
            except Exception:
                continue
    return None


def extraer_coordenadas_de_html(html: str, url: str = ""):
    """(lat, lon, fuente) o None. Orden: meta place:, Maps, JSON suelto.
    Solo acepta pares lat ~18-23 / lon ~-106--101 si están en Jalisco,
    o cualquier par válido si no hay otro candidato (el caller filtra
    por Jalisco después)."""
    if not html and not url:
        return None
    latlon = extraer_coordenadas_de_url(url)
    if latlon:
        return latlon
    if not html:
        return None
    # meta place:location:latitude / longitude
    m_lat = re.search(r'place:location:latitude["\'][^>]*content=["\'](-?\d+\.\d+)', html, re.I)
    m_lon = re.search(r'place:location:longitude["\'][^>]*content=["\'](-?\d+\.\d+)', html, re.I)
    if m_lat and m_lon:
        try:
            lat, lon = float(m_lat.group(1)), float(m_lon.group(1))
            if coords_validas(lat, lon):
                return (lat, lon, "meta-place")
        except Exception:
            pass
    # Google Maps embebido: /@lat,lon o !3dlat!4dlon o center=lat,lon
    for pat in [r"/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)",
                r"!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)",
                r"center=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)"]:
        m = re.search(pat, html)
        if m:
            try:
                lat, lon = float(m.group(1)), float(m.group(2))
                if coords_validas(lat, lon):
                    return (lat, lon, "google-maps")
            except Exception:
                continue
    # JSON suelto: "latitude": 20.73, "longitude": -103.38 (o lat/lng)
    for m in re.finditer(
            r'"(?:latitude|lat)"\s*:\s*(-?\d{1,2}\.\d+)[^}]{0,80}?"(?:longitude|lng|lon)"\s*:\s*(-?\d{1,3}\.\d+)',
            html):
        try:
            lat, lon = float(m.group(1)), float(m.group(2))
            if coords_validas(lat, lon):
                return (lat, lon, "json-html")
        except Exception:
            continue
    return None


def cargar_lugares_conocidos(ruta_entrada: str):
    """Venue -> (lat, lon) desde lugares.json, si existe junto a la entrada
    o junto al script. Solo lugares con coords válidas en Jalisco."""
    candidatos = []
    try:
        base = os.path.dirname(os.path.abspath(ruta_entrada))
        candidatos += [os.path.join(base, "lugares.json"),
                       os.path.join(base, "..", "lugares.json"),
                       os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lugares.json"),
                       "lugares.json"]
    except Exception:
        candidatos = ["lugares.json"]
    for ruta in candidatos:
        if ruta and os.path.exists(ruta):
            try:
                data = json.load(open(ruta, encoding="utf-8"))
                mapa = {}
                for lug in data if isinstance(data, list) else []:
                    lat, lon = coords_del_evento(lug)
                    if lat is None or not coords_en_jalisco(lat, lon):
                        continue
                    for clave in {normalizar_venue(lug.get("venue_name", "")),
                                  normalizar_venue(lug.get("name", ""))}:
                        if clave:
                            mapa[clave] = (lat, lon)
                if mapa:
                    print(f"  📍 lugares.json: {len(mapa)} venues conocidos ({ruta})")
                    return mapa
            except Exception as e:
                print(f"⚠️ No se pudo leer lugares.json ({ruta}): {e}")
    return {}


def construir_mapa_venues_desde_eventos(eventos: list):
    """Venue -> (lat, lon) sacado de la propia lista: si el mismo venue
    aparece en >=2 eventos con las mismas coords (en Jalisco), esas
    coords son las del venue. No se inventa nada: es dato de tu archivo.
    Cubre Auditorio Telmex, Teatro Diana, Arena Guadalajara, etc."""
    from collections import Counter, defaultdict
    por_venue = defaultdict(list)
    for ev in eventos:
        venue = normalizar_venue(ev.get("venue_name", ""))
        if not venue or len(venue) < 3 or es_venue_corrupto(ev.get("venue_name")):
            continue
        lat, lon = coords_del_evento(ev)
        if lat is None or not coords_en_jalisco(lat, lon):
            continue
        por_venue[venue].append((round(lat, 5), round(lon, 5)))
    mapa = {}
    for venue, coords in por_venue.items():
        top, n = Counter(coords).most_common(1)[0]
        if n >= 2:
            mapa[venue] = top
    if mapa:
        print(f"  📍 Venues aprendidos de tu propia lista: {len(mapa)}")
    return mapa


def buscar_coordenadas_conocidas(ev: dict, mapa_venues: dict):
    """(lat, lon, fuente) o None, sin entrar a internet."""
    venue = normalizar_venue(ev.get("venue_name", ""))
    if venue in mapa_venues:
        lat, lon = mapa_venues[venue]
        return (lat, lon, "venue_conocido")
    # Nombre exacto del venue verificado (Auditorio Telmex, etc.)
    if venue in VENUES_VERIFICADOS:
        lat, lon = VENUES_VERIFICADOS[venue]
        return (lat, lon, "venue_verificado")
    # Venue con sufijo "(GDL)", " - Guadalajara", etc.
    venue_limpio = re.sub(r"\s*\(gdl\)\s*$", "", venue).strip()
    if venue_limpio in mapa_venues:
        lat, lon = mapa_venues[venue_limpio]
        return (lat, lon, "venue_conocido")
    if venue_limpio in VENUES_VERIFICADOS:
        lat, lon = VENUES_VERIFICADOS[venue_limpio]
        return (lat, lon, "venue_verificado")
    return None



# ---------------------------------------------------------------------------
# Caché de URLs
# ---------------------------------------------------------------------------
def cargar_cache(ruta):
    if not os.path.exists(ruta):
        return {}
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f) or {}
    except Exception:
        return {}


def guardar_cache(ruta, cache):
    try:
        with open(ruta, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"⚠️ No se pudo guardar caché: {e}")


def _fetch_con_requests(url):
    resp = _sesion.get(url, timeout=REQUEST_TIMEOUT, allow_redirects=True)
    return resp.status_code, resp.url, resp.text[:200000]


def _fetch_con_urllib(url):
    import urllib.request
    req = urllib.request.Request(url, headers=CABECERAS)
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as r:
        return r.status, r.url, r.read(200000).decode("utf-8", "ignore")


def fetch_pagina(url):
    """(status, url_final, html). Lanza excepción en timeout/error de red."""
    if _TIENE_REQUESTS:
        return _fetch_con_requests(url)
    return _fetch_con_urllib(url)


def validar_url(url: str, cache: dict, hoy: date, forzar: bool = False) -> dict:
    """Valida una URL y, de paso, extrae fecha/nombre si la página los trae.
    Usa caché de 7 días. Nunca borra por 403/429/5xx/timeout."""
    if not url or not re.match(r"^https?://", url):
        return {"ok": False, "motivo": "url_invalida", "detalle": "URL vacía o sin esquema",
                "status": None, "url_final": "", "extraido": {}}
    clave = canonical_url(url)
    if not forzar and clave in cache:
        ent = cache[clave]
        try:
            ts = datetime.fromisoformat(ent.get("ts", "2000-01-01"))
            if datetime.now() - ts < timedelta(days=CACHE_TTL_DIAS):
                r = dict(ent["resultado"])
                r["desde_cache"] = True
                return r
        except Exception:
            pass

    try:
        status, url_final, html = fetch_pagina(url)
    except Exception as e:
        msg = str(e).lower()
        motivo = "url_timeout" if "timed out" in msg or "timeout" in msg else "url_sin_conexion"
        # Temporal: se conserva, no se borra
        res = {"ok": True, "motivo": motivo, "detalle": f"No se pudo conectar ({e}); se conserva para reintentar",
               "status": None, "url_final": "", "extraido": {}, "reintentar": True}
        cache[clave] = {"ts": datetime.now().isoformat(), "resultado": res}
        return res

    extraido = extraer_de_html(html, url, hoy) if status == 200 else {}

    if status in (404, 410):
        res = {"ok": False, "motivo": "url_rota", "detalle": f"HTTP {status}",
               "status": status, "url_final": url_final, "extraido": extraido}
    elif 500 <= status < 600:
        res = {"ok": True, "motivo": "ok_error_temporal",
               "detalle": f"HTTP {status} (caída temporal, se conserva)",
               "status": status, "url_final": url_final, "extraido": extraido, "reintentar": True}
    elif status in (401, 403, 429):
        res = {"ok": True, "motivo": "ok_no_verificable",
               "detalle": f"HTTP {status} (bloquea bots, se conserva)",
               "status": status, "url_final": url_final, "extraido": extraido, "reintentar": True}
    elif es_redireccion_sospechosa(url, url_final):
        res = {"ok": False, "motivo": "url_redirigida",
               "detalle": f"Redirige a {url_final}", "status": status,
               "url_final": url_final, "extraido": extraido}
    elif extraido.get("event_status") == "EventCancelled":
        res = {"ok": False, "motivo": "evento_cancelado",
               "detalle": "JSON-LD eventStatus=EventCancelled",
               "status": status, "url_final": url_final, "extraido": extraido}
    elif extraido.get("event_status") == "EventPostponed":
        # Pospuesto: no borrar todavía, el caller intentará actualizar fecha
        res = {"ok": True, "motivo": "evento_pospuesto",
               "detalle": "JSON-LD eventStatus=EventPostponed",
               "status": status, "url_final": url_final, "extraido": extraido}
    else:
        texto = re.sub(r"<[^>]+>", " ", html)
        texto = html_lib.unescape(re.sub(r"\s+", " ", texto))[:20000]
        frase = contiene_frase(texto, FRASES_CANCELADO)
        if frase:
            res = {"ok": False, "motivo": "evento_cancelado",
                   "detalle": f"Frase detectada: '{frase}'",
                   "status": status, "url_final": url_final, "extraido": extraido}
        elif contiene_frase(texto, FRASES_POSPUESTO):
            res = {"ok": True, "motivo": "evento_pospuesto",
                   "detalle": "Texto indica pospuesto / nueva fecha",
                   "status": status, "url_final": url_final, "extraido": extraido}
        else:
            agotado = contiene_frase(texto, FRASES_AGOTADO)
            res = {"ok": True, "motivo": "ok_agotado" if agotado else "ok",
                   "detalle": f"HTTP {status}" + (" (agotado, se conserva)" if agotado else ""),
                   "status": status, "url_final": url_final, "extraido": extraido}

    cache[clave] = {"ts": datetime.now().isoformat(), "resultado": res}
    return res


# ---------------------------------------------------------------------------
# Duplicados
# ---------------------------------------------------------------------------
def puntuacion_completitud(ev: dict) -> int:
    p = 0
    if ev.get("image_url"):
        p += 2
    if len(str(ev.get("summary") or "")) > 50:
        p += 2
    if ev.get("start_time"):
        p += 1
    if ev.get("venue_name") and not es_venue_corrupto(ev.get("venue_name")):
        p += 1
    if ev.get("latitude") and ev.get("longitude"):
        p += 1
    host = urlparse(ev.get("url") or "").netloc.lower()
    if any(b in host for b in BOLETERAS):
        p += 1
    if ev.get("category") and ev.get("category") != "events":
        p += 1
    return p


def clave_evento(ev: dict) -> str:
    """Huella estable para el historial: nombre|fecha|venue."""
    return (f"{nombre_para_comparar(ev.get('name', ''))}|"
            f"{(ev.get('start_date') or '')[:10]}|"
            f"{normalizar_venue(ev.get('venue_name', ''))}")


def eliminar_duplicados(eventos: list):
    """Devuelve (unicos, duplicados).
    Regla de oro: distinta fecha o distinta hora = NO es duplicado."""
    # El mejor primero, para que el que se conserve sea el más completo
    ordenados = sorted(eventos, key=lambda e: (-puntuacion_completitud(e),
                                               str(e.get("name") or "")))
    unicos, duplicados = [], []
    # La hora VA en la clave: misma fecha a distinta hora = distinta
    # función, nunca duplicado. Si una copia no trae hora, el paso
    # fuzzy de abajo la puede detectar (ahí hora vacía no bloquea).
    vistos_url_fecha = {}   # canonical_url|fecha|hora -> evento conservado
    vistos_exactos = {}     # nombre|fecha|venue|hora -> evento conservado

    for ev in ordenados:
        fecha = (ev.get("start_date") or "")[:10]
        hora = parsear_hora(ev.get("start_time") or "")
        nombre_n = nombre_para_comparar(ev.get("name", ""))
        venue_n = normalizar_venue(ev.get("venue_name", ""))
        url_c = canonical_url(ev.get("url", ""))

        conservado = None
        motivo_dup = ""
        # 1) Misma URL canónica + misma fecha + misma hora
        if url_c and fecha:
            k = f"{url_c}|{fecha}|{hora}"
            if k in vistos_url_fecha:
                conservado, motivo_dup = vistos_url_fecha[k], "misma_url_y_fecha"
        # 2) Mismo nombre + misma fecha + mismo venue + misma hora
        if not conservado and nombre_n and fecha:
            k = f"{nombre_n}|{fecha}|{venue_n}|{hora}"
            if k in vistos_exactos:
                conservado, motivo_dup = vistos_exactos[k], "mismo_nombre_fecha_venue"
        # 3) Fuzzy: nombre >=92% parecido + misma fecha + misma hora
        #    (o una de las horas vacía) + venue parecido o vacío en un lado.
        #    Solo se compara dentro de la misma fecha, así no hay falsos
        #    positivos entre funciones de días distintos.
        if not conservado and nombre_n and fecha:
            for u in unicos:
                if (u.get("start_date") or "")[:10] != fecha:
                    continue
                hora_u = parsear_hora(u.get("start_time") or "")
                if hora and hora_u and hora != hora_u:
                    continue  # distinta hora = distinta función
                sim_nombre = difflib.SequenceMatcher(
                    None, nombre_n, nombre_para_comparar(u.get("name", ""))).ratio()
                if sim_nombre < 0.92:
                    continue
                venue_u = normalizar_venue(u.get("venue_name", ""))
                sim_venue = difflib.SequenceMatcher(None, venue_n, venue_u).ratio() if venue_n and venue_u else 1.0
                if sim_venue >= 0.8 or not venue_n or not venue_u:
                    conservado, motivo_dup = u, f"nombre_similar_{sim_nombre:.2f}_misma_fecha"
                    break

        if conservado is not None:
            duplicados.append({"evento": ev, "motivo": motivo_dup,
                               "conservado_id": conservado.get("id", ""),
                               "conservado_name": conservado.get("name", "")})
        else:
            unicos.append(ev)
            if url_c and fecha:
                vistos_url_fecha[f"{url_c}|{fecha}|{hora}"] = ev
            if nombre_n and fecha:
                vistos_exactos[f"{nombre_n}|{fecha}|{venue_n}|{hora}"] = ev

    # Devolver en orden de fecha/nombre para que el archivo quede legible
    unicos.sort(key=lambda e: ((e.get("start_date") or "9999"),
                               str(e.get("name") or "")))
    return unicos, duplicados


# ---------------------------------------------------------------------------
# Validación de una lista
# ---------------------------------------------------------------------------
def validar_lista(eventos: list, hoy: date, etiqueta: str, cache: dict,
                  workers: int = 5, offline: bool = False,
                  solo_sin_fecha: bool = False, limite: int = 0,
                  mapa_venues: dict = None):
    validos, eliminados, duplicados_out, sin_fecha, revision, detalle = [], [], [], [], [], []
    sin_coordenadas = []  # cuarentena: sin lat/lon y sin poder recuperarlas
    mapa_venues = mapa_venues or {}
    total = len(eventos)
    if limite:
        eventos = eventos[:limite]
        total = len(eventos)
    print(f"\n{'='*60}\n  Validando {etiqueta}: {total} eventos\n{'='*60}")

    # --- Fase 0: normalizar fechas/horas que vienen en otro formato ---
    for ev in eventos:
        f = parsear_fecha_flexible(ev.get("start_date"), hoy)
        if f and str(ev.get("start_date"))[:10] != f.isoformat():
            ev["start_date"] = f.isoformat()
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "fecha_normalizada", "detalle": f"-> {f.isoformat()}"})
        h = parsear_hora(ev.get("start_time") or "")
        if h and ev.get("start_time") != h:
            ev["start_time"] = h

    # --- Fase 1: sin fecha -> intentar recuperar desde la URL ---
    pendientes, recuperados_n = [], 0
    for ev in eventos:
        fecha_ok = (not es_fecha_placeholder(ev.get("start_date", ""))
                    and parsear_fecha_flexible(ev.get("start_date"), hoy) is not None)
        if fecha_ok:
            pendientes.append(ev)
            continue
        # Sin fecha válida: buscar en URL, resumen y nombre
        f_rec = extraer_fecha_de_url(ev.get("url", ""))
        fuente = "url_slug" if f_rec else ""
        if not f_rec:
            f_rec = parsear_fecha_flexible(ev.get("summary", ""), hoy)
            fuente = "summary" if f_rec else ""
        if f_rec and f_rec >= hoy:
            ev["start_date"] = f_rec.isoformat()
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "fecha_recuperada", "detalle": f"{f_rec.isoformat()} desde {fuente}",
                            "start_date": f_rec.isoformat()})
            recuperados_n += 1
            pendientes.append(ev)
            continue
        if offline or es_red_social(ev.get("url", "")) or not ev.get("url"):
            sin_fecha.append({"evento": ev, "motivo": "sin_fecha_no_recuperable",
                              "detalle": "Sin fecha y sin URL útil para recuperarla (o red social/offline)"})
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "sin_fecha_no_recuperable", "start_date": ev.get("start_date", "")})
            continue
        # Se intentará por red en la fase 1b (con workers)
        pendientes.append(ev)  # marcador temporal, se resuelve abajo
        ev["_needs_date_recovery"] = True

    # Fase 1b: recuperación por red, en paralelo
    a_recuperar = [e for e in pendientes if e.pop("_needs_date_recovery", False)]
    if a_recuperar and not offline:
        print(f"  🔍 {len(a_recuperar)} sin fecha: volviendo a entrar a su link...")
        with ThreadPoolExecutor(max_workers=workers) as ex:
            futs = {ex.submit(validar_url, e.get("url", ""), cache, hoy): e for e in a_recuperar}
            for fut in as_completed(futs):
                ev = futs[fut]
                try:
                    res = fut.result()
                except Exception as ex2:
                    res = {"ok": True, "motivo": "ok_sin_conexion", "extraido": {}}
                ext = res.get("extraido") or {}
                f_rec = parsear_fecha_flexible(ext.get("start_date"), hoy)
                if f_rec and f_rec >= hoy and ext.get("confianza") in ("alta", "media"):
                    ev["start_date"] = f_rec.isoformat()
                    if ext.get("start_time"):
                        ev["start_time"] = ext["start_time"]
                    if es_nombre_generico_o_corrupto(ev.get("name")) and ext.get("name"):
                        ev["name"] = ext["name"]
                    if es_venue_corrupto(ev.get("venue_name")) and ext.get("venue"):
                        ev["venue_name"] = ext["venue"]
                    detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                                    "motivo": "fecha_recuperada",
                                    "detalle": f"{f_rec.isoformat()} desde {res.get('url_final') or ev.get('url')} (confianza {ext.get('confianza')}, JSON-LD/time)",
                                    "start_date": f_rec.isoformat()})
                    recuperados_n += 1
                elif f_rec and f_rec < hoy:
                    eliminados.append({"evento": ev, "motivo": "fecha_pasada",
                                       "detalle": f"La fuente dice {f_rec.isoformat()} < hoy"})
                    pendientes.remove(ev)
                else:
                    # Confianza baja o sin fecha: a cuarentena, no a la basura
                    sin_fecha.append({"evento": ev, "motivo": "sin_fecha_no_recuperable",
                                      "detalle": f"Se entró al link pero no se encontró fecha fiable (confianza {ext.get('confianza') or 'ninguna'})"})
                    detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                                    "motivo": "sin_fecha_no_recuperable", "start_date": ev.get("start_date", "")})
                    pendientes.remove(ev)
        print(f"  ✅ Fechas recuperadas desde la web: {recuperados_n}")

    # --- Fase 1c: coordenadas y fuera de Jalisco (sin gastar red todavía) ---
    # Regla: fuera de Jalisco se omite por completo. Sin lat/lon se intenta
    # recuperar primero de venues conocidos / URL, y lo demás se intentará
    # en Fase 4 con lo que traiga la página (JSON-LD / Maps / JSON).
    _pendientes_geo = []
    _rec_geo = 0
    for ev in pendientes:
        # 1) Ciudad explícitamente fuera (Lima, Madrid, Barcelona...)
        if ciudad_fuera_de_jalisco(ev):
            eliminados.append({"evento": ev, "motivo": "fuera_de_jalisco",
                               "detalle": f"venue_city={ev.get('venue_city')} (fuera de Jalisco)"})
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "fuera_de_jalisco", "start_date": ev.get("start_date", "")})
            continue
        lat, lon = coords_del_evento(ev)
        if lat is not None and coords_en_jalisco(lat, lon):
            _pendientes_geo.append(ev)
            continue
        if lat is not None and not coords_en_jalisco(lat, lon):
            # Coords fuera, pero la ciudad dice Jalisco: puede ser dato
            # erróneo de la fuente, se intentará recuperar antes de borrar.
            if not ciudad_es_jalisco(ev):
                eliminados.append({"evento": ev, "motivo": "fuera_de_jalisco",
                                   "detalle": f"Coords {lat},{lon} fuera de Jalisco"})
                detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                                "motivo": "fuera_de_jalisco", "start_date": ev.get("start_date", "")})
                continue
            ev["_needs_geo_recovery"] = True
            _pendientes_geo.append(ev)
            continue
        # Sin coords: 1) venues conocidos, 2) coords en la propia URL
        conocido = buscar_coordenadas_conocidas(ev, mapa_venues)
        if conocido:
            ev["latitude"], ev["longitude"] = str(conocido[0]), str(conocido[1])
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "coordenadas_recuperadas",
                            "detalle": f"{conocido[0]},{conocido[1]} desde {conocido[2]} ({ev.get('venue_name', '')})",
                            "start_date": ev.get("start_date", "")})
            _rec_geo += 1
            _pendientes_geo.append(ev)
            continue
        latlon_url = extraer_coordenadas_de_url(ev.get("url", ""))
        if latlon_url and coords_en_jalisco(latlon_url[0], latlon_url[1]):
            ev["latitude"], ev["longitude"] = str(latlon_url[0]), str(latlon_url[1])
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "coordenadas_recuperadas",
                            "detalle": f"{latlon_url[0]},{latlon_url[1]} desde URL", "start_date": ev.get("start_date", "")})
            _rec_geo += 1
            _pendientes_geo.append(ev)
            continue
        if latlon_url and not coords_en_jalisco(latlon_url[0], latlon_url[1]):
            eliminados.append({"evento": ev, "motivo": "fuera_de_jalisco",
                               "detalle": f"Coords en URL {latlon_url[0]},{latlon_url[1]} fuera de Jalisco"})
            continue
        ev["_needs_geo_recovery"] = True
        _pendientes_geo.append(ev)
    pendientes = _pendientes_geo
    if _rec_geo:
        print(f"  📍 Coordenadas recuperadas sin internet (venue conocido / URL): {_rec_geo}")

    # --- Fase 2: fechas pasadas (sin gastar red) ---
    en_pie = []
    for ev in pendientes:
        f = parsear_fecha_flexible(ev.get("start_date"), hoy)
        fin = parsear_fecha_flexible(ev.get("end_date"), hoy) if ev.get("end_date") else None
        if f and f < hoy and not (fin and fin >= hoy):
            eliminados.append({"evento": ev, "motivo": "fecha_pasada",
                               "detalle": f"Fecha {f.isoformat()} < hoy {hoy.isoformat()}"})
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev.get("name", ""),
                            "motivo": "fecha_pasada", "start_date": f.isoformat()})
        else:
            en_pie.append(ev)

    # --- Fase 3: duplicados (después de recuperar fechas, para no
    #     conservar dos copias de un evento cuya fecha se acaba de arreglar) ---
    unicos, dups = eliminar_duplicados(en_pie)
    for d in dups:
        duplicados_out.append(d)
        detalle.append({"origen": etiqueta, "id": d["evento"].get("id", ""), "name": d["evento"].get("name", ""),
                        "motivo": "duplicado", "detalle": f"{d['motivo']}; se conserva {d['conservado_id']}",
                        "start_date": d["evento"].get("start_date", "")})
    if dups:
        print(f"  🧹 Duplicados reales eliminados: {len(dups)} "
              f"(mismo nombre + distinta fecha NO se tocó)")

    # --- Fase 4: validar URL de los que quedan (en paralelo, con caché) ---
    def _procesar_url(ev):
        url = (ev.get("url") or "").strip()
        nombre = (ev.get("name") or "(sin nombre)").strip()
        if es_red_social(url):
            return ev, {"motivo": "omitido_red_social", "detalle": "Red social: no se valida con bot"}, None
        if offline:
            return ev, {"motivo": "omitido_offline", "detalle": "Modo offline"}, None
        res = validar_url(url, cache, hoy)
        return ev, res, res

    if solo_sin_fecha:
        # En este modo solo interesaba la recuperación de fecha
        return unicos, eliminados, duplicados_out, sin_fecha, revision, detalle, sin_coordenadas

    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = {ex.submit(_procesar_url, ev): ev for ev in unicos}
        for i, fut in enumerate(as_completed(futs), 1):
            ev, res, _ = fut.result()
            nombre = ev.get("name", "")
            fecha = ev.get("start_date", "")
            url = ev.get("url", "")
            if res["motivo"] in ("omitido_red_social", "omitido_offline"):
                # Sin web no se puede recuperar coords: si faltan, cuarentena
                lat0, lon0 = coords_del_evento(ev)
                if lat0 is None:
                    sin_coordenadas.append({"evento": ev, "motivo": "sin_coordenadas_no_recuperables",
                                            "detalle": "Sin lat/lon y sin web para recuperarlas (red social/offline)"})
                    detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                    "url": url, "start_date": fecha, "motivo": "sin_coordenadas_no_recuperables"})
                    continue
                validos.append(ev)
                detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                "url": url, "start_date": fecha, "motivo": res["motivo"], "detalle": res["detalle"]})
                continue
            # La fuente puede traer fecha/nombre nuevos aunque ya tenía fecha
            ext = res.get("extraido") or {}
            # --- Coordenadas desde la página (JSON-LD geo / Maps / JSON) ---
            # Solo si la URL es válida: un evento cancelado/roto se elimina
            # por ese motivo, no se manda a cuarentena de coords.
            if res.get("ok") and (ev.pop("_needs_geo_recovery", False) or coords_del_evento(ev)[0] is None):
                lat_ext = parsear_coordenada(ext.get("latitude"))
                lon_ext = parsear_coordenada(ext.get("longitude"))
                if lat_ext is not None and lon_ext is not None:
                    if coords_en_jalisco(lat_ext, lon_ext):
                        ev["latitude"], ev["longitude"] = str(lat_ext), str(lon_ext)
                        detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                        "motivo": "coordenadas_recuperadas",
                                        "detalle": f"{lat_ext},{lon_ext} desde {ext.get('coord_fuente') or 'la página'}",
                                        "start_date": ev.get("start_date", "")})
                    else:
                        eliminados.append({"evento": ev, "motivo": "fuera_de_jalisco",
                                           "detalle": f"La página trae coords {lat_ext},{lon_ext} fuera de Jalisco"})
                        detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                        "motivo": "fuera_de_jalisco", "start_date": ev.get("start_date", "")})
                        continue
                else:
                    # Último intento: el venue pudo actualizarse desde la página
                    conocido = buscar_coordenadas_conocidas(ev, mapa_venues)
                    if conocido:
                        ev["latitude"], ev["longitude"] = str(conocido[0]), str(conocido[1])
                        detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                        "motivo": "coordenadas_recuperadas",
                                        "detalle": f"{conocido[0]},{conocido[1]} desde {conocido[2]}",
                                        "start_date": ev.get("start_date", "")})
                    else:
                        sin_coordenadas.append({"evento": ev, "motivo": "sin_coordenadas_no_recuperables",
                                                "detalle": "Se entró al link pero no se encontraron lat/lon fiables"})
                        detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                        "url": url, "start_date": ev.get("start_date", ""),
                                        "motivo": "sin_coordenadas_no_recuperables"})
                        continue
            # Si tenía coords fuera de Jalisco y la ciudad no es Jalisco, ya
            # se eliminó en Fase 1c; si llegó aquí con coords fuera, fuera.
            lat_f, lon_f = coords_del_evento(ev)
            if lat_f is not None and not coords_en_jalisco(lat_f, lon_f):
                eliminados.append({"evento": ev, "motivo": "fuera_de_jalisco",
                                   "detalle": f"Coords {lat_f},{lon_f} fuera de Jalisco"})
                continue
            if res.get("ok") and ext.get("start_date"):
                f_nueva = parsear_fecha_flexible(ext["start_date"], hoy)
                if f_nueva and f_nueva.isoformat() != (fecha or "")[:10] and ext.get("confianza") == "alta":
                    if f_nueva < hoy:
                        eliminados.append({"evento": ev, "motivo": "fecha_pasada",
                                           "detalle": f"La fuente actualizó la fecha a {f_nueva.isoformat()} (< hoy)"})
                        detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                        "motivo": "fecha_pasada", "start_date": f_nueva.isoformat()})
                        continue
                    ev["start_date"] = f_nueva.isoformat()
                    if ext.get("start_time"):
                        ev["start_time"] = ext["start_time"]
                    detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                                    "motivo": "fecha_actualizada_desde_fuente",
                                    "detalle": f"-> {f_nueva.isoformat()} (JSON-LD)", "start_date": f_nueva.isoformat()})
                if es_nombre_generico_o_corrupto(ev.get("name")) and ext.get("name"):
                    ev["name"] = ext["name"]
                    detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": ev["name"],
                                    "motivo": "nombre_actualizado_desde_fuente", "detalle": ext["name"]})
                if es_venue_corrupto(ev.get("venue_name")) and ext.get("venue"):
                    ev["venue_name"] = ext["venue"]
            detalle.append({"origen": etiqueta, "id": ev.get("id", ""), "name": nombre,
                            "url": url, "start_date": ev.get("start_date", ""),
                            "motivo": res["motivo"], "detalle": res["detalle"],
                            "status": res.get("status"), "url_final": res.get("url_final", "")})
            if res["ok"]:
                if res.get("reintentar"):
                    revision.append({"evento": ev, "motivo": res["motivo"], "detalle": res["detalle"]})
                if res["motivo"] == "ok_agotado":
                    ev["_agotado"] = True
                validos.append(ev)
            else:
                eliminados.append({"evento": ev, "motivo": res["motivo"],
                                   "detalle": res["detalle"], "status": res.get("status"),
                                   "url_final": res.get("url_final", "")})
            if i % 50 == 0:
                print(f"    ... {i}/{len(unicos)} URLs revisadas")

    # Limpiar marcas internas para que no se cuelen en el JSON de salida
    for ev in validos:
        ev.pop("_needs_geo_recovery", None)
    validos.sort(key=lambda e: ((e.get("start_date") or "9999"), str(e.get("name") or "")))
    if sin_coordenadas:
        print(f"  📍 Sin coordenadas y sin poder recuperarlas: {len(sin_coordenadas)} (cuarentena)")
    return validos, eliminados, duplicados_out, sin_fecha, revision, detalle, sin_coordenadas


# ---------------------------------------------------------------------------
# Historial
# ---------------------------------------------------------------------------
def cargar_historial(ruta):
    if not os.path.exists(ruta):
        return []
    try:
        with open(ruta, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception as e:
        print(f"⚠️ No se pudo leer {ruta}: {e}")
        return []


def guardar_historial(ruta, historial):
    if len(historial) > MAX_HISTORIAL:
        historial = historial[-MAX_HISTORIAL:]
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(historial, f, ensure_ascii=False, indent=2)


def comparar_con_anterior(actual, historial):
    res = {"comparacion_valida": False, "corrida_anterior": None,
           "main_nuevos": [], "main_desaparecidos": [], "main_mantenidos": 0,
           "ds_nuevos": [], "ds_desaparecidos": [], "ds_mantenidos": 0}
    if not historial:
        return res
    anterior = historial[-1]
    res["corrida_anterior"] = anterior
    ant_main = set(anterior.get("main", {}).get("keys", []))
    act_main = set(actual.get("main", {}).get("keys", []))
    res["main_nuevos"] = sorted(act_main - ant_main)
    res["main_desaparecidos"] = sorted(ant_main - act_main)
    res["main_mantenidos"] = len(act_main & ant_main)
    if actual.get("actualizo_dataset") and anterior.get("actualizo_dataset"):
        ant_ds = set(anterior.get("dataset", {}).get("keys", []))
        act_ds = set(actual.get("dataset", {}).get("keys", []))
        res["ds_nuevos"] = sorted(act_ds - ant_ds)
        res["ds_desaparecidos"] = sorted(ant_ds - act_ds)
        res["ds_mantenidos"] = len(act_ds & ant_ds)
    res["comparacion_valida"] = True
    return res


# ---------------------------------------------------------------------------
# Resumen para Cintia
# ---------------------------------------------------------------------------
def formatear_fecha(fecha_str):
    f = parsear_fecha_flexible(fecha_str)
    return f.strftime("%d/%m/%Y") if f else (fecha_str or "Sin fecha")


def generar_resumen(path, hoy, tot_main_in, validos_main, eliminados_main,
                    duplicados_main, sin_fecha_main, revision_main,
                    tot_ds_in, validos_ds, eliminados_ds, duplicados_ds,
                    sin_fecha_ds, actualizo_dataset, comparacion,
                    sin_coord_main=None, sin_coord_ds=None):
    ahora = datetime.now().strftime("%d/%m/%Y a las %H:%M:%S")
    L = []

    def desglose(elims):
        from collections import Counter
        return Counter(e["motivo"] for e in elims)

    d_main, d_ds = desglose(eliminados_main), desglose(eliminados_ds)
    L += ["=" * 74, "        RESUMEN DE VALIDACIÓN DE EVENTOS v2 – PARA CINTIA",
          "=" * 74, f"Fecha del reporte: {ahora}",
          f"Fecha de corte (hoy): {hoy.strftime('%d/%m/%Y')}", "Supervisora: Cintia", ""]
    sin_coord_main = sin_coord_main or []
    sin_coord_ds = sin_coord_ds or []
    L += ["=" * 74, "  TOTALES", "=" * 74,
          f"  eventos: antes {tot_main_in} -> después {len(validos_main)} "
          f"(eliminados {len(eliminados_main)}, duplicados {len(duplicados_main)}, "
          f"sin fecha en cuarentena {len(sin_fecha_main)}, sin coords {len(sin_coord_main)})"]
    if actualizo_dataset:
        L.append(f"  dataset: antes {tot_ds_in} -> después {len(validos_ds)} "
                 f"(eliminados {len(eliminados_ds)}, duplicados {len(duplicados_ds)}, "
                 f"sin fecha {len(sin_fecha_ds)}, sin coords {len(sin_coord_ds)})")
    L.append("")
    L += ["=" * 74, "  COMPARATIVA CON LA ÚLTIMA VALIDACIÓN", "=" * 74]
    if not comparacion.get("comparacion_valida"):
        L += ["  ℹ️ Primera corrida con historial. La próxima mostrará nuevos/desaparecidos.", ""]
    else:
        ant = comparacion["corrida_anterior"]
        L += [f"  Corrida anterior: {ant.get('timestamp', '')}",
              f"  main: nuevos {len(comparacion['main_nuevos'])} | "
              f"desaparecidos {len(comparacion['main_desaparecidos'])} | "
              f"mantenidos {comparacion['main_mantenidos']}"]
        if actualizo_dataset:
            L.append(f"  dataset: nuevos {len(comparacion['ds_nuevos'])} | "
                     f"desaparecidos {len(comparacion['ds_desaparecidos'])} | "
                     f"mantenidos {comparacion['ds_mantenidos']}")
        L.append("")
    # Nuevos
    L += ["=" * 74, "  EVENTOS NUEVOS DESDE LA ÚLTIMA VALIDACIÓN", "=" * 74]
    mapa = {clave_evento(e): e for e in validos_main}
    nuevos = comparacion.get("main_nuevos", []) if comparacion.get("comparacion_valida") else []
    if not nuevos:
        L += ["  (No se agregaron eventos nuevos en esta corrida)", ""]
    else:
        for i, k in enumerate(nuevos, 1):
            ev = mapa.get(k, {})
            L += [f"  {i}. {ev.get('name', k)}",
                  f"     📅 {formatear_fecha(ev.get('start_date', ''))}  "
                  f"🕒 {ev.get('start_time', '') or 'sin hora'}  "
                  f"📍 {ev.get('venue_name', '')}, {ev.get('venue_city', '')}",
                  f"     🔗 {ev.get('url', '')}" if ev.get("url") else ""]
        L.append("")
    # Eliminados por motivo
    L += ["=" * 74, "  ELIMINADOS POR MOTIVO (main)", "=" * 74]
    for mot, n in sorted(d_main.items()):
        L.append(f"  • {mot}: {n}")
    if duplicados_main:
        L += ["", "  Duplicados eliminados (se conserva el más completo):"]
        for d in duplicados_main[:30]:
            ev = d["evento"]
            L.append(f"  • {ev.get('name')} — {formatear_fecha(ev.get('start_date', ''))} "
                     f"({d['motivo']}; se conserva {d['conservado_id']})")
        if len(duplicados_main) > 30:
            L.append(f"  ... y {len(duplicados_main) - 30} más (ver eventos_duplicados.json)")
    if sin_fecha_main:
        L += ["", f"  ⚠️ Sin fecha y sin poder recuperarla: {len(sin_fecha_main)} "
              "(en eventos_sin_fecha.json, NO borrados del todo)"]
        for s in sin_fecha_main[:15]:
            ev = s["evento"]
            L.append(f"  • {ev.get('name')} — {ev.get('url', '')}")
    if sin_coord_main:
        L += ["", f"  📍 Sin coordenadas y sin poder recuperarlas: {len(sin_coord_main)} "
              "(en eventos_sin_coordenadas.json, NO borrados del todo)"]
        for s in sin_coord_main[:15]:
            ev = s["evento"]
            L.append(f"  • {ev.get('name')} — {ev.get('venue_name', '')}, {ev.get('venue_city', '')} — {ev.get('url', '')}")
    fuera_main = [e for e in eliminados_main if e["motivo"] == "fuera_de_jalisco"]
    if fuera_main:
        L += ["", f"  🗺️ Fuera de Jalisco (omitidos por completo): {len(fuera_main)} "
              "(ver eventos_fuera_jalisco.json)"]
        for s in fuera_main[:15]:
            ev = s["evento"]
            L.append(f"  • {ev.get('name')} — {ev.get('venue_city', '')} — {ev.get('url', '')}")
    if revision_main:
        L += ["", f"  👀 Para revisar (403/5xx/timeout, se conservaron): {len(revision_main)} "
              "(ver eventos_revision.json)"]
    L += ["", "=" * 74, "  Fin del reporte. Generado por validar_eventos_v2.py", "=" * 74]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(x for x in L if x != "") + "\n")
    print(f"\n📝 Resumen para Cintia: {path}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def cargar_json_lista(ruta):
    with open(ruta, encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        return data
    return [data] if isinstance(data, dict) else []


def guardar_json(ruta, data):
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def main():
    p = argparse.ArgumentParser(description="Validador de eventos v2 (2DTODAY)")
    p.add_argument("--entrada", default=ARCHIVO_ENTRADA)
    p.add_argument("--salida", default=ARCHIVO_SALIDA)
    p.add_argument("--hoy", default=None, help="Fecha de corte YYYY-MM-DD (default: hoy)")
    p.add_argument("--actualizar-dataset", action="store_true")
    p.add_argument("--dataset", default=ARCHIVO_DATASET)
    p.add_argument("--dry-run", action="store_true", help="No escribe ningún archivo")
    p.add_argument("--offline", action="store_true", help="Sin red: solo fechas + duplicados")
    p.add_argument("--solo-sin-fecha", action="store_true",
                   help="Solo recupera fechas; no valida URLs ni borra por URL")
    p.add_argument("--mantener-sin-fecha", action="store_true",
                   help="Conserva en la salida los eventos sin fecha no recuperable")
    p.add_argument("--mantener-sin-coordenadas", action="store_true",
                   help="Conserva en la salida los eventos sin coords no recuperables")
    p.add_argument("--lugares", default=None,
                   help="Ruta a lugares.json (default: auto-detectar junto a la entrada)")
    p.add_argument("--workers", type=int, default=5, help="Peticiones en paralelo (default 5)")
    p.add_argument("--limite", type=int, default=0, help="Probar solo con N eventos")
    p.add_argument("--cache", default=ARCHIVO_CACHE)
    p.add_argument("--validar-imagenes", action="store_true",
                   help="Si image_url da 404, la vacía (no borra el evento)")
    args = p.parse_args()

    hoy = date.today()
    if args.hoy:
        try:
            hoy = datetime.strptime(args.hoy, "%Y-%m-%d").date()
        except Exception:
            print(f"❌ --hoy inválido: {args.hoy}. Usando hoy del sistema.")

    print("🧹 Validador de eventos v2")
    print(f"📅 Corte: {hoy.isoformat()}  |  offline={args.offline}  dry-run={args.dry_run}  workers={args.workers}")
    if not _TIENE_REQUESTS:
        print("ℹ️ requests no disponible, usando urllib (sin bs4, no hace falta).")
    if not os.path.exists(args.entrada):
        print(f"❌ No existe: {args.entrada}")
        sys.exit(1)

    eventos_main = cargar_json_lista(args.entrada)
    total_main_in = len(eventos_main)
    print(f"📦 {args.entrada}: {total_main_in} eventos")
    eventos_ds, total_ds_in = [], 0
    if args.actualizar_dataset and os.path.exists(args.dataset):
        eventos_ds = cargar_json_lista(args.dataset)
        total_ds_in = len(eventos_ds)
        print(f"📦 {args.dataset}: {total_ds_in} eventos")

    cache = cargar_cache(args.cache)
    historial = cargar_historial(ARCHIVO_HISTORIAL)
    print(f"📚 Corridas anteriores: {len(historial)}  |  URLs en caché: {len(cache)}")
    t0 = time.time()

    # Mapa de venues conocidos: lugares.json + la propia lista (ambos
    # archivos si se valida el dataset también). Es lo que permite
    # recuperar lat/lon sin entrar al link en muchos casos.
    _todos = list(eventos_main) + list(eventos_ds)
    mapa_venues = {}
    if args.lugares:
        try:
            _lug = json.load(open(args.lugares, encoding="utf-8"))
            for lug in _lug if isinstance(_lug, list) else []:
                lat, lon = coords_del_evento(lug)
                if lat is not None and coords_en_jalisco(lat, lon):
                    for clave in {normalizar_venue(lug.get("venue_name", "")),
                                  normalizar_venue(lug.get("name", ""))}:
                        if clave:
                            mapa_venues[clave] = (lat, lon)
        except Exception as e:
            print(f"⚠️ No se pudo leer --lugares {args.lugares}: {e}")
    else:
        mapa_venues.update(cargar_lugares_conocidos(args.entrada))
    mapa_venues.update(construir_mapa_venues_desde_eventos(_todos))

    validos_main, elim_main, dup_main, sf_main, rev_main, det_main, sc_main = validar_lista(
        eventos_main, hoy, "eventos", cache, args.workers, args.offline,
        args.solo_sin_fecha, args.limite, mapa_venues)
    validos_ds, elim_ds, dup_ds, sf_ds, rev_ds, det_ds, sc_ds = [], [], [], [], [], [], []
    if args.actualizar_dataset and eventos_ds:
        validos_ds, elim_ds, dup_ds, sf_ds, rev_ds, det_ds, sc_ds = validar_lista(
            eventos_ds, hoy, "dataset", cache, args.workers, args.offline,
            args.solo_sin_fecha, args.limite, mapa_venues)

    if args.mantener_sin_fecha:
        validos_main += [s["evento"] for s in sf_main]
        validos_ds += [s["evento"] for s in sf_ds]
    if args.mantener_sin_coordenadas:
        validos_main += [s["evento"] for s in sc_main]
        validos_ds += [s["evento"] for s in sc_ds]

    # Comparativa con historial (huella nombre|fecha|venue)
    registro = {
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "fecha_corte": hoy.isoformat(),
        "main": {"in": total_main_in, "out": len(validos_main),
                 "keys": [clave_evento(e) for e in validos_main]},
        "dataset": {"in": total_ds_in if args.actualizar_dataset else None,
                    "out": len(validos_ds) if args.actualizar_dataset else None,
                    "keys": [clave_evento(e) for e in validos_ds] if args.actualizar_dataset else []},
        "actualizo_dataset": args.actualizar_dataset,
    }
    comparacion = comparar_con_anterior(registro, historial)
    duracion = time.time() - t0

    # --- Salidas ---
    base_dir = os.path.dirname(os.path.abspath(args.salida)) or "."
    def _ruta(nombre):
        return os.path.join(base_dir, nombre)

    if args.dry_run:
        print("\n🔎 DRY-RUN: no se escribió ningún archivo.")
    else:
        # Backup antes de sobrescribir
        if os.path.exists(args.salida):
            bak = f"{args.salida}.bak-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
            shutil.copy2(args.salida, bak)
            print(f"💾 Backup: {bak}")
        guardar_json(args.salida, validos_main)
        print(f"💾 {args.salida}: {len(validos_main)} válidos")
        if args.actualizar_dataset and (validos_ds or elim_ds):
            if os.path.exists(args.dataset):
                shutil.copy2(args.dataset, f"{args.dataset}.bak-{datetime.now().strftime('%Y%m%d-%H%M%S')}")
            guardar_json(args.dataset, validos_ds)
            print(f"💾 {args.dataset}: {len(validos_ds)} válidos")
        guardar_json(ARCHIVO_DETALLE, det_main + det_ds)
        guardar_json(_ruta("eventos_eliminados.json"),
                     [{"evento": e["evento"], "motivo": e["motivo"], "detalle": e["detalle"]}
                      for e in elim_main + elim_ds])
        guardar_json(_ruta("eventos_duplicados.json"), dup_main + dup_ds)
        guardar_json(_ruta("eventos_sin_fecha.json"), sf_main + sf_ds)
        guardar_json(_ruta("eventos_sin_coordenadas.json"), sc_main + sc_ds)
        guardar_json(_ruta("eventos_fuera_jalisco.json"),
                     [{"evento": e["evento"], "motivo": e["motivo"], "detalle": e["detalle"]}
                      for e in (elim_main + elim_ds) if e["motivo"] == "fuera_de_jalisco"])
        guardar_json(_ruta("eventos_revision.json"), rev_main + rev_ds)
        historial.append(registro)
        guardar_historial(ARCHIVO_HISTORIAL, historial)
        guardar_cache(args.cache, cache)
        generar_resumen(ARCHIVO_RESUMEN, hoy, total_main_in, validos_main, elim_main,
                        dup_main, sf_main, rev_main, total_ds_in, validos_ds,
                        elim_ds, dup_ds, sf_ds, args.actualizar_dataset, comparacion,
                        sin_coord_main=sc_main, sin_coord_ds=sc_ds)

    print("\n" + "=" * 60)
    print("✅ Validación v2 completada.")
    print(f"   main: antes {total_main_in} -> válidos {len(validos_main)} | "
          f"eliminados {len(elim_main)} | duplicados {len(dup_main)} | sin fecha {len(sf_main)} | "
          f"sin coords {len(sc_main)} | revisión {len(rev_main)}")
    if args.actualizar_dataset:
        print(f"   dataset: antes {total_ds_in} -> válidos {len(validos_ds)} | "
              f"eliminados {len(elim_ds)} | duplicados {len(dup_ds)} | sin fecha {len(sf_ds)} | "
              f"sin coords {len(sc_ds)}")
    if comparacion["comparacion_valida"]:
        print(f"   📊 vs anterior: nuevos {len(comparacion['main_nuevos'])} | "
              f"desaparecidos {len(comparacion['main_desaparecidos'])} | "
              f"mantenidos {comparacion['main_mantenidos']}")
    print(f"   ⏱️ Duración: {duracion:.1f} s")
    print("=" * 60)


if __name__ == "__main__":
    main()
