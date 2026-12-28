#!/usr/bin/env python3
"""Valida la arquitectura escalable v20 (cero carpetas por evento).

Comprueba:
  - en la raíz solo quedan carpetas fijas de app/secciones;
  - no existen colecciones por id (eventos/, lugares/, carreras/...);
  - existe la única plantilla evento/index.html y la única función
    api/evento.js, y vercel.json reescribe /:id -> /api/evento?id=:id;
  - el sitemap lista www.2dtoday.com.mx/<id>/ para cada ficha del índice
    (mismo cálculo que js/detalle.js / generar-paginas-seo.py);
  - los hubs enlazan a ../evento/?id=<id> (existe en Laragon/GitHub) y
    ningún enlace interno de hubs/app apunta a una carpeta por evento
    ni contiene dist-seo.

Uso: python3 scripts/validar-enlaces-mas-detalles.py
"""
import importlib.util
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse, parse_qs

RAIZ = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location(
    "generar_paginas_seo", RAIZ / "scripts" / "generar-paginas-seo.py")
seo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seo)

FIJAS = seo.CARPETAS_FIJAS | {"data"}


def main():
    fallos = []
    carpetas = sorted(d.name for d in RAIZ.iterdir() if d.is_dir())
    sobrantes = [c for c in carpetas if c not in FIJAS]
    if sobrantes:
        fallos.append(f"Carpetas no fijas en raíz: {sobrantes[:10]}")
    for coleccion in seo.COLECCIONES_V19:
        if (RAIZ / coleccion).exists():
            fallos.append(f"Colección por id sigue existiendo: {coleccion}/")
    if not (RAIZ / "evento" / "index.html").exists():
        fallos.append("Falta la plantilla única evento/index.html")
    if not (RAIZ / "api" / "evento.js").exists():
        fallos.append("Falta la función única api/evento.js")

    vercel = json.loads((RAIZ / "vercel.json").read_text(encoding="utf-8"))
    rewrites = {(r.get("source"), r.get("destination"))
                for r in vercel.get("rewrites", [])}
    if ("/:id", "/api/evento?id=:id") not in rewrites:
        fallos.append("vercel.json no reescribe /:id -> /api/evento?id=:id")

    datos = {
        "eventos": seo.leer_json("eventos.json"),
        "lugares": seo.leer_json("lugares.json"),
        "carreras": seo.leer_json("carreras.json"),
        "bazares": seo.leer_json("bazares.json"),
        "publicidad": seo.leer_json("publicidad.json"),
        "escapadas": seo.leer_json("escapadas.json"),
        "tours": seo.leer_json("tour.json"),
        "rutasComida": seo.leer_json("rutas-de-comida.json"),
    }
    indice, _ = seo.construir_indice(datos)
    sitemap = (RAIZ / "sitemap.xml").read_text(encoding="utf-8")
    if "dist-seo" in sitemap:
        fallos.append("sitemap.xml contiene dist-seo")
    for url_id in indice:
        if f"<loc>https://www.2dtoday.com.mx/{url_id}/</loc>" not in sitemap:
            fallos.append(f"Falta en sitemap: /{url_id}/")
    total_sitemap = sitemap.count("<url>")

    enlaces = 0
    for hub in ("hoy", "fin-de-semana", "conciertos", "bazares"):
        pagina = RAIZ / hub / "index.html"
        if not pagina.exists():
            fallos.append(f"Falta hub {hub}/index.html")
            continue
        texto = pagina.read_text(encoding="utf-8")
        if f'rel="canonical" href="https://www.2dtoday.com.mx/{hub}/"' not in texto:
            fallos.append(f"Canonical distinta en hub {hub}/")
        for enlace in re.findall(r'(?:href|src)="([^"]+)"', texto):
            if "dist-seo" in enlace:
                fallos.append(f"dist-seo en {hub}: {enlace}")
                continue
            if enlace.startswith(("http://", "https://", "mailto:", "tel:", "#", "data:")):
                continue
            enlaces += 1
            parsed = urlparse(enlace)
            destino = unquote(parsed.path)
            if destino.endswith("evento/") or destino == "../evento/":
                ids = parse_qs(parsed.query).get("id", [])
                if not ids or ids[0] not in indice:
                    fallos.append(f"Hub {hub}: evento/?id= sin ficha: {enlace}")
                continue
            ruta = (pagina.parent / destino).resolve()
            if destino.endswith("/"):
                ok = (ruta / "index.html").exists()
            elif destino in ("", "../"):
                ok = (RAIZ / "index.html").exists()
            else:
                ok = ruta.exists()
            if not ok:
                fallos.append(f"Hub {hub}: enlace roto {enlace}")

    for archivo in [RAIZ / "index.html", RAIZ / "js" / "app.js",
                    RAIZ / "js" / "detalle.js", RAIZ / "evento" / "index.html"]:
        if archivo.exists() and "dist-seo" in archivo.read_text(
                encoding="utf-8", errors="ignore"):
            fallos.append(f"dist-seo en {archivo.relative_to(RAIZ)}")

    print(f"Carpetas raíz: {len(carpetas)} ({', '.join(carpetas)})")
    print(f"Fichas en índice sin carpetas: {len(indice)}")
    print(f"URLs en sitemap.xml: {total_sitemap}")
    print(f"Enlaces internos de hubs verificados: {enlaces}")
    if fallos:
        print("\nFALLOS:")
        for fallo in fallos[:30]:
            print(" -", fallo)
        return 1
    print("OK: cero carpetas por evento, plantilla y función únicas.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
