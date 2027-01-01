/* escalabilidad.js — 2DTODAY v28
   Índices en memoria, búsqueda por tokens, clusters ligeros y
   paginación para que la app siga normal con miles de registros.
   Sin dependencias y sin DOM: se prueba con node (20,000 eventos). */

/* Inicio de normalizarTextoEscala */
export function normalizarTextoEscala(valor) {
  return String(valor ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
/* Fin de normalizarTextoEscala */

/* Inicio de tokensEscala */
export function tokensEscala(valor) {
  return [...new Set(normalizarTextoEscala(valor).split(' ').filter((t) => t.length >= 2))];
}
/* Fin de tokensEscala */

/* Inicio de agregarAIndice */
function agregarAIndice(mapa, clave, item) {
  if (!clave) return;
  const lista = mapa.get(clave);
  if (lista) lista.push(item); else mapa.set(clave, [item]);
}
/* Fin de agregarAIndice */

/* Inicio de construirIndices */
export function construirIndices(items, opciones = {}) {
  const textoDe = opciones.textoDe || ((item) => [item.name, item.title, item.venue_name,
    item.venue_city, item.destination_city, item.category, item.categoryLabel, item.summary].join(' '));
  const indices = {
    todos: [], porId: new Map(), porCategoria: new Map(), porFecha: new Map(),
    porCiudad: new Map(), porToken: new Map(), textoPorItem: new WeakMap(),
  };
  for (const item of items || []) {
    if (!item) continue;
    indices.todos.push(item);
    if (item.id !== undefined && item.id !== null && item.id !== '') {
      agregarAIndice(indices.porId, String(item.id), item);
    }
    agregarAIndice(indices.porCategoria, normalizarTextoEscala(item.category), item);
    agregarAIndice(indices.porFecha, String(item.start_date || ''), item);
    agregarAIndice(indices.porCiudad,
      normalizarTextoEscala(item.venue_city || item.ciudad || item.city || item.destination_city), item);
    const texto = normalizarTextoEscala(textoDe(item));
    indices.textoPorItem.set(item, texto);
    for (const token of tokensEscala(texto)) agregarAIndice(indices.porToken, token, item);
  }
  indices.todos.sort((a, b) =>
    String(a.start_date || '9999-12-31').localeCompare(String(b.start_date || '9999-12-31')) ||
    String(a.start_time || '').localeCompare(String(b.start_time || '')));
  return indices;
}
/* Fin de construirIndices */

/* Inicio de interseccionListas */
function interseccionListas(listas) {
  if (!listas.length) return null;
  const ordenadas = [...listas].sort((a, b) => a.length - b.length);
  let resultado = ordenadas[0];
  for (const lista of ordenadas.slice(1)) {
    const conjunto = new Set(lista);
    resultado = resultado.filter((item) => conjunto.has(item));
    if (!resultado.length) break;
  }
  return resultado;
}
/* Fin de interseccionListas */

/* Inicio de candidatosIndices */
export function candidatosIndices(indices, filtros = {}) {
  if (!indices) return [];
  const listas = [];
  if (filtros.categoria) listas.push(indices.porCategoria.get(normalizarTextoEscala(filtros.categoria)) || []);
  if (filtros.ciudad) listas.push(indices.porCiudad.get(normalizarTextoEscala(filtros.ciudad)) || []);
  if (Array.isArray(filtros.fechas) && filtros.fechas.length) {
    listas.push(filtros.fechas.flatMap((fecha) => indices.porFecha.get(String(fecha)) || []));
  } else if (filtros.desde || filtros.hasta) {
    const desde = filtros.desde || '0000-01-01';
    const hasta = filtros.hasta || '9999-12-31';
    const porFecha = [];
    for (const [fecha, items] of indices.porFecha) {
      if (fecha && fecha >= desde && fecha <= hasta) porFecha.push(...items);
    }
    listas.push(porFecha);
  }
  const texto = normalizarTextoEscala(filtros.texto || '');
  if (texto) {
    const tokens = tokensEscala(texto);
    if (tokens.length) {
      // Prefijo: "conci" encuentra "concierto" sin recorrer cada registro.
      for (const token of tokens) {
        let coincidencias = indices.porToken.get(token);
        if (!coincidencias) {
          coincidencias = [];
          for (const [clave, items] of indices.porToken) {
            if (clave.startsWith(token)) coincidencias.push(...items);
          }
          coincidencias = [...new Set(coincidencias)];
        }
        listas.push(coincidencias);
      }
    }
  }
  const candidatos = interseccionListas(listas);
  if (!candidatos) return indices.todos;
  if (!texto) return candidatos;
  return candidatos.filter((item) => (indices.textoPorItem.get(item) || '').includes(texto) ||
    tokensEscala(texto).every((token) => (indices.textoPorItem.get(item) || '').includes(token)));
}
/* Fin de candidatosIndices */

/* Inicio de tamanoCeldaCluster */
/* Celda continua según zoom (v30): sin saltos bruscos de umbral;
   al acercar, la celda se achica poco a poco y el cluster se abre
   gradualmente. A zoom >= 12.3 ya no se agrupa. */
export function tamanoCeldaCluster(zoom = 12) {
  if (zoom >= 12.3) return 0;
  return Math.min(0.6, 0.016 * Math.pow(1.85, 11.5 - zoom));
}
/* Fin de tamanoCeldaCluster */

/* Inicio de agruparPines */
export function agruparPines(entradas, zoom = 12) {
  const celda = tamanoCeldaCluster(zoom);
  if (!celda) return entradas.map((entrada) => ({ ...entrada, cluster: false, total: 1 }));
  const grupos = new Map();
  for (const entrada of entradas || []) {
    const coords = entrada.coords;
    if (!coords) continue;
    const clave = `${Math.floor(coords.lat / celda)}:${Math.floor(coords.lng / celda)}`;
    const grupo = grupos.get(clave) || [];
    grupo.push(entrada);
    grupos.set(clave, grupo);
  }
  return [...grupos.entries()].map(([claveCelda, grupo]) => {
    if (grupo.length === 1) return { ...grupo[0], cluster: false, total: 1 };
    const lat = grupo.reduce((suma, x) => suma + x.coords.lat, 0) / grupo.length;
    const lng = grupo.reduce((suma, x) => suma + x.coords.lng, 0) / grupo.length;
    const principal = grupo.find((x) => x.item?.is_sponsored) || grupo[0];
    // claveCelda estable: el mismo cluster se reutiliza y solo cambia
    // su número/centro al hacer zoom, sin parpadear ni recrearse.
    return { ...principal, coords: { lat, lng }, cluster: true, total: grupo.length, claveCelda, items: grupo.map((x) => x.item) };
  });
}
/* Fin de agruparPines */

/* Inicio de paginarLista */
export function paginarLista(lista, limite = 40, pagina = 0) {
  const total = (lista || []).length;
  const inicio = Math.max(0, pagina) * limite;
  return {
    items: (lista || []).slice(inicio, inicio + limite),
    total,
    hayMas: inicio + limite < total,
    siguientePagina: pagina + 1,
  };
}
/* Fin de paginarLista */

/* Inicio de medirEscala */
export function medirEscala(nombre, fn, activo = false) {
  if (!activo) return fn();
  const inicio = performance.now();
  const resultado = fn();
  console.debug(`[2DTODAY escala] ${nombre}: ${(performance.now() - inicio).toFixed(1)} ms`);
  return resultado;
}
/* Fin de medirEscala */
