#!/usr/bin/env python3
"""
Valida que CADA enlace "Más Detalles" / "Página del evento" que la app
puede generar apunta a una página que existe en disco.

Replica la misma asignación de URLs que js/app.js (paginaDe) y que
scripts/generar-paginas-seo.py:
  - eventos:    dist-seo/<id-sanitizado>/index.html   (canónica /<id>/)
  - lugares:    dist-seo/lugares/<slug>/index.html
  - carreras:   dist-seo/carreras/<id>/index.html
  - publicidad: dist-seo/publicidad/<id>/index.html
  - escapadas:  dist-seo/escapadas/<id>/index.html
  - rutas:      dist-seo/rutas-de-comida/<id>/index.html

Uso: python3 scripts/validar-enlaces-mas-detalles.py
Sale con código 1 si falta alguna página o su canonical no coincide.
"""
import importlib.util
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location(
    "generar_paginas_seo", RAIZ / "scripts" / "generar-paginas-seo.py")
seo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seo)  # solo define funciones; main() no corre


def leer(nombre):
    ruta = RAIZ / nombre
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return datos if isinstance(datos, list) else []


def main():
    eventos, lugares = leer("eventos.json"), leer("lugares.json")
    fallos, total = [], 0

    def comprobar(path, nombre):
        nonlocal total
        total += 1
        archivo = RAIZ / "dist-seo" / path / "index.html"
        if not archivo.exists():
            fallos.append(f"FALTA dist-seo/{path}/index.html  ({nombre})")
            return
        texto = archivo.read_text(encoding="utf-8")
        canonica = f"https://www.2dtoday.com.mx/{path}/"
        if f'rel="canonical" href="{canonica}"' not in texto:
            fallos.append(f"CANONICAL distinta en dist-seo/{path}/ (esperaba {canonica})")

    # Eventos: mismo orden fecha/hora/nombre y desambiguación que la app.
    seleccion = [e for e in eventos
                 if seo.parse_fecha(e.get("start_date")) and seo.limpiar_texto(e.get("name"))]
    seleccion.sort(key=lambda e: (e["start_date"], e.get("start_time") or "", e["name"]))
    usados = set()
    for e in seleccion:
        base = seo.sanitizar_id(e.get("id"))
        url_id = base
        if url_id in usados:
            url_id = f"{base}-{e['start_date']}"
        n = 2
        while url_id in usados:
            url_id = f"{base}-{e['start_date']}-{n}"; n += 1
        usados.add(url_id)
        comprobar(url_id, e.get("name"))
    print(f"Eventos verificados: {len(seleccion)}")

    usados_lugares = set()
    n_lugares = 0
    for lugar in lugares:
        if not seo.limpiar_texto(lugar.get("name")):
            continue
        slug = seo.slug_unico(seo.slugify(lugar["name"]), usados_lugares)
        comprobar(f"lugares/{slug}", lugar.get("name")); n_lugares += 1
    print(f"Lugares verificados: {n_lugares}")

    for archivo, prefijo in [("carreras.json", "carreras"),
                             ("publicidad.json", "publicidad"),
                             ("escapadas.json", "escapadas"),
                             ("rutas-de-comida.json", "rutas-de-comida")]:
        items = [x for x in leer(archivo) if seo.limpiar_texto(x.get("name"))]
        usados_tipo = set()
        for item in items:
            base = seo.sanitizar_id(item.get("id"))
            url_id, n = base, 2
            while url_id in usados_tipo:
                url_id = f"{base}-{n}"; n += 1
            usados_tipo.add(url_id)
            comprobar(f"{prefijo}/{url_id}", item.get("name"))
        print(f"{archivo} verificados: {len(items)}")

    print(f"TOTAL enlaces Más Detalles verificados contra disco: {total}")
    if fallos:
        print(f"FALLOS: {len(fallos)}")
        for f in fallos[:30]:
            print(" -", f)
        return 1
    print("OK: todos los enlaces Más Detalles apuntan a una página existente.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
