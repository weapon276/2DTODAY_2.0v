/* asistente.js — 2DTODAY v26 (v24 + conectado con Perfect Day)
   Asistente SIN IA: flujo guiado por botones + palabras clave sobre los
   datos YA cargados por la app (eventos, lugares, bazares, carreras,
   Gastronomía, escapadas y publicidad). No llama a ningún servicio,
   no inventa eventos, horas ni precios: si no hay datos para lo que se
   pide, lo dice y sugiere opciones que sí existen en la app.
   Avatar y textos propios de 2DTODAY (logo.png de la app). De la
   referencia visual solo se toma la idea de flujo burbuja -> preguntas
   con botones; ningún diseño, color, personaje ni texto ajeno.
   La lógica pura (interpretarConsulta / buscarResultadosAsistente) no
   toca el DOM: se puede verificar con node sin navegador. */
import { detectarAmenidadesTexto, tieneAmenidad, textoAmenidades, amenidadesVerificadas } from "./amenidades.js"; // v25
import { catOf, iconoPinCategoriaHTML } from "./categorias.js"; // v26: mismo icono del pin en tarjetas
import { esTourActivo, esTourGratis, etiquetaPrecioTour, tourCaeEnFechas } from "./tours.js"; // v27: tour.json

/* Inicio de normalizarTextoAsistente */
export function normalizarTextoAsistente(valor) {
  return String(valor ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').trim();
}
/* Fin de normalizarTextoAsistente */

/* Inicio de escaparHtmlAsistente */
function escaparHtmlAsistente(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* Fin de escaparHtmlAsistente */

/* Inicio de interpretarConsulta */
/* Palabras clave -> filtros combinables. Ej.: "conciertos gratis este
   fin de semana para niños cerca de mí" activa fecha finde + conciertos
   + gratis + familia + cerca. Sin palabra conocida, el texto completo
   queda como término libre para buscar en nombre/lugar/resumen. */
export function interpretarConsulta(texto) {
  const q = ` ${normalizarTextoAsistente(texto)} `;
  const tiene = (...frases) => frases.some((f) => q.includes(f));
  const consulta = {
    textoOriginal: String(texto ?? '').trim(),
    intencion: null,       // 'explorar' | 'planear' | null
    fecha: null,           // 'hoy' | 'manana' | 'finde' | '7dias' | 'mes' | null
    categoria: null,       // clave interna de abajo o categoría de datos
    familia: false,
    gratis: false,
    cerca: false,
    con: null,             // v26: 'solo' | 'pareja' | 'familia' -> Perfect Day paso 2
    presupuesto: null,     // v26: 'gratis'|'300'|'700'|'1500'|'sin-limite' -> paso 3
    ciudad: null,          // v26: destino -> Perfect Day paso 5
    amenidades: [], // v25: claves Qué tiene pedidas
    termino: '',
  };
  if (tiene('planear', 'planifica', 'itinerario', 'perfect day', 'mi plan', 'viaje', 'armar mi dia', 'que hacer en un dia')) {
    consulta.intencion = 'planear';
  } else if (tiene('explorar', 'ver opciones', 'que hay')) {
    consulta.intencion = 'explorar';
  }
  if (tiene('fin de semana', 'finde', 'sabado', 'domingo')) consulta.fecha = 'finde';
  else if (tiene('manana')) consulta.fecha = 'manana';
  else if (tiene('hoy', 'esta noche', 'ahorita')) consulta.fecha = 'hoy';
  else if (tiene('semana', '7 dias', 'proximos dias')) consulta.fecha = '7dias';
  else if (tiene('este mes', 'del mes')) consulta.fecha = 'mes';

  // v25: amenidades del lugar ("parque con asadores", "pista para
  // correr", "canchas", "perros"): solo se responde con true verificado.
  consulta.amenidades = detectarAmenidadesTexto(q);
  // Categorías pedidas por Alan + algunas de datos que ya existen.
  if (tiene('concierto', 'musica en vivo', 'tocada', 'banda en vivo')) consulta.categoria = 'conciertos';
  else if (tiene('museo')) consulta.categoria = 'museum';
  else if (tiene('bazar', 'tianguis', 'mercadito')) consulta.categoria = 'bazar';
  else if (tiene('unidad deportiva', 'unidades deportivas', 'polideportivo', 'deportiva')) consulta.categoria = 'unidad_deportiva';
  else if (tiene('carrera', 'maraton', 'running') || (tiene('correr') && !consulta.amenidades.includes('pista_correr'))) consulta.categoria = 'carreras';
  else if (tiene('comer', 'comida', 'gastronomia', 'restaurante', 'antojo', 'cenar', 'desayunar')) consulta.categoria = 'comer';
  else if (tiene('escapada', 'escapadita', 'tour', 'paseo fuera', 'salir de la ciudad')) consulta.categoria = 'escapadas';
  else if (tiene('teatro', 'obra de teatro')) consulta.categoria = 'theatre';
  else if (tiene('parque', 'aire libre')) consulta.categoria = 'park';
  else if (tiene('galeria', 'exposicion', 'arte')) consulta.categoria = 'art_gallery';
  else if (tiene('monumento')) consulta.categoria = 'monument';
  else if (tiene('cine', 'pelicula')) consulta.categoria = 'movie_theater';
  else if (tiene('boliche')) consulta.categoria = 'bowling_alley';
  else if (tiene('biblioteca', 'libros')) consulta.categoria = 'library';
  else if (tiene('festival')) consulta.categoria = 'festival';

  consulta.familia = tiene('nino', 'nina', 'familia', 'familiar', 'infantil', 'bebe', 'hijos');
  consulta.gratis = tiene('gratis', 'gratuito', 'gratuita', 'entrada libre', 'sin costo', 'sin pagar');
  // v26: respuestas que alimentan el cuestionario de Perfect Day.
  if (tiene('solo yo', 'voy solo', 'voy sola', 'para mi solo', 'para mi sola')) consulta.con = 'solo';
  else if (tiene('en pareja', 'con mi pareja', 'romantico')) consulta.con = 'pareja';
  else if (consulta.familia) consulta.con = 'familia';
  if (consulta.gratis) consulta.presupuesto = 'gratis';
  else if (tiene('economico', 'barato', 'poco presupuesto', 'hasta 300')) consulta.presupuesto = '300';
  else if (tiene('moderado', 'hasta 700')) consulta.presupuesto = '700';
  else if (tiene('premium', 'hasta 1500', 'hasta 1,500')) consulta.presupuesto = '1500';
  else if (tiene('sin limite', 'sin tope', 'lo que cueste')) consulta.presupuesto = 'sin-limite';
  if (tiene('guadalajara', 'jalisco', 'tlaquepaque', 'zapopan', 'tonala')) consulta.ciudad = 'Guadalajara';
  else if (tiene('ciudad de mexico', 'cdmx')) consulta.ciudad = 'Ciudad de México';
  else if (tiene('monterrey')) consulta.ciudad = 'Monterrey';
  else if (tiene('medellin')) consulta.ciudad = 'Medellín';
  consulta.cerca = tiene('cerca de mi', 'cerca de aqui', 'a mi alrededor', 'alrededor de mi', 'cerca');

  const reconocida = !!(consulta.intencion || consulta.fecha || consulta.categoria ||
    consulta.familia || consulta.gratis || consulta.cerca || consulta.amenidades.length ||
    consulta.con || consulta.presupuesto || consulta.ciudad);
  if (!reconocida) consulta.termino = normalizarTextoAsistente(texto);
  return consulta;
}
/* Fin de interpretarConsulta */

/* Inicio de claveFechaAsistente */
function claveFechaAsistente(fecha) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/* Fin de claveFechaAsistente */

/* Inicio de rangoFechaAsistente */
/* Rango [desde, hasta] en claves YYYY-MM-DD según el filtro pedido.
   Sin filtro de fecha: desde hoy en adelante (lo ya pasado no se
   recomienda). Los lugares permanentes no se esconden por fecha. */
export function rangoFechaAsistente(fecha, hoy = new Date()) {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const sumar = (dias) => { const d = new Date(base); d.setDate(d.getDate() + dias); return d; };
  if (fecha === 'hoy') return [claveFechaAsistente(base), claveFechaAsistente(base)];
  if (fecha === 'manana') return [claveFechaAsistente(sumar(1)), claveFechaAsistente(sumar(1))];
  if (fecha === 'finde') {
    const sab = sumar((6 - base.getDay() + 7) % 7);
    const dom = new Date(sab); dom.setDate(sab.getDate() + 1);
    return [claveFechaAsistente(sab), claveFechaAsistente(dom)];
  }
  if (fecha === '7dias') return [claveFechaAsistente(base), claveFechaAsistente(sumar(7))];
  if (fecha === 'mes') {
    const fin = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return [claveFechaAsistente(base), claveFechaAsistente(fin)];
  }
  return [claveFechaAsistente(base), '9999-12-31'];
}
/* Fin de rangoFechaAsistente */

/* Inicio de distanciaKmAsistente */
export function distanciaKmAsistente(a, b) {
  if (!a || !b) return Infinity;
  const rad = (g) => g * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
/* Fin de distanciaKmAsistente */

/* Inicio de coordsAsistente */
function coordsAsistente(item) {
  const lat = Number(item?.latitude ?? item?.lat);
  const lng = Number(item?.longitude ?? item?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) return null;
  if (lat < 14 || lat > 33 || lng < -119 || lng > -86) return null;
  return { lat, lng };
}
/* Fin de coordsAsistente */

/* Inicio de textoBuscableAsistente */
function textoBuscableAsistente(item) {
  return normalizarTextoAsistente([
    item.name, item.title, item.venue_name, item.venue, item.venue_city,
    item.destination_city, item.destination_state, (item.days || []).join(' '),
    item._esTour && esTourGratis(item) ? 'gratis gratuito tour' : '',
    item.categoryLabel, item.categoriaLabel, item.summary, item.description, textoAmenidades(item),
  ].filter(Boolean).join(' '));
}
/* Fin de textoBuscableAsistente */

/* Inicio de esGratisAsistente */
/* Gratis SOLO si la fuente lo dice en los datos cargados (precio 0 /
   "gratis" / "entrada libre" en el texto). Sin dato de precio no se
   afirma que algo sea gratis. */
function esGratisAsistente(item) {
  if (item._esTour || item.category === 'tour') return esTourGratis(item);
  const precio = item.price ?? item.precio ?? item.costo;
  if (precio === 0 || precio === '0') return true;
  const texto = normalizarTextoAsistente(`${precio ?? ''} ${item.summary ?? ''} ${item.description ?? ''}`);
  return /(^|\s)(gratis|gratuito|gratuita|entrada libre|sin costo)(\s|$|[.,])/.test(texto);
}
/* Fin de esGratisAsistente */

/* Inicio de esFamiliarAsistente */
function esFamiliarAsistente(item) {
  const audiencia = item.audience || item.audiencia || {};
  if (audiencia.kids || audiencia.bebes) return true;
  const texto = textoBuscableAsistente(item);
  return /familiar|infantil|para ninos|ninos y/.test(texto) ||
    ['amusement_park', 'zoo', 'aquarium'].includes(item.category);
}
/* Fin de esFamiliarAsistente */

/* Inicio de coincideCategoriaAsistente */
function coincideCategoriaAsistente(item, categoria) {
  if (!categoria) return true;
  const texto = textoBuscableAsistente(item);
  if (categoria === 'conciertos') {
    return /concierto|musica/.test(normalizarTextoAsistente(item.categoryLabel || '')) ||
      /concierto/.test(texto);
  }
  if (categoria === 'bazar') return !!item._esBazar;
  if (categoria === 'carreras') return !!item._esCarrera;
  if (categoria === 'comer') {
    return !!item._esRutaComida ||
      (!!item._esPublicidad && /comida|restaurante|gastronomia|antojo|cocina/.test(texto));
  }
  if (categoria === 'escapadas') return !!item._esEscapada || !!item._esTour; // v27: tours en Escapaditas
  return item.category === categoria;
}
/* Fin de coincideCategoriaAsistente */

/* Inicio de esDemoAsistente */
/* Demo/ejemplo como en carreras.js/bazares.js: siempre visible y
   marcado Demo, nunca presentado como real. */
export function esDemoAsistente(item) {
  if (item?.demo === true) return true;
  const texto = `${item?.route_status || ''} ${item?.id || ''} ${item?.name || ''}`.toLowerCase();
  return /ejemplo|demo/.test(texto);
}
/* Fin de esDemoAsistente */

/* Inicio de buscarResultadosAsistente */
/* Busca SOLO en los datos ya cargados. Devuelve { resultados, total }
   con resultados [{ item, distanciaKm }] ordenados: por distancia si
   se pidió cerca de mí; si no, primero lo fechado próximo y después
   los lugares permanentes (en museos/parques/etc. el lugar va primero,
   porque eso es lo que se está pidiendo). */
export function buscarResultadosAsistente(datos, consulta, opciones = {}) {
  const limite = opciones.limite || 8;
  const hoy = opciones.hoy || new Date();
  const ubicacion = opciones.ubicacion || null;
  // Cerca de mí sin fecha = lo de hoy + lugares permanentes, como el pop-out.
  const [desde, hasta] = rangoFechaAsistente(consulta.fecha || (consulta.cerca ? 'hoy' : null), hoy);
  const todo = [
    ...(datos.eventos || []),
    ...(datos.lugares || []).map((l) => ({ ...l, _esLugar: true })),
    ...(datos.bazares || []).map((b) => ({ ...b, _esBazar: true, category: 'bazar' })),
    ...(datos.carreras || []).map((c) => ({ ...c, _esCarrera: true })),
    ...(datos.rutasComida || []).filter((r) => r.active !== false)
      .map((r) => ({ ...r, _esRutaComida: true, category: 'rutas_comida' })),
    // Escapadas: misma regla que el panel de la app (solo activas que
    // no sean plantilla de formato).
    ...(datos.escapadas || []).filter((t) => t.active !== false && t.is_sponsored === true && t.is_template !== true)
      .map((t) => ({ ...t, _esEscapada: true })),
    // v27: tours de tour.json, gratis o pagados, sin exigir patrocinio.
    ...(datos.tours || datos.tour || []).filter(esTourActivo)
      .map((t) => ({ ...t, _esTour: true, category: 'tour' })),
    ...(datos.publicidad || []).filter((a) => a && a.active !== false)
      .map((a) => ({ ...a, _esPublicidad: true, is_sponsored: true })),
  ];
  const nombresDias = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const vistos = new Set();
  const resultados = [];
  for (const item of todo) {
    if (!item || !(item.name || item.title)) continue;
    const clave = `${item._esLugar ? 'lugar' : item._esBazar ? 'bazar' : item._esCarrera ? 'carrera' : 'item'}:${item.id ?? item.name}`;
    if (vistos.has(clave)) continue;
    // Fecha: lugares permanentes siempre; bazar recurrente por sus
    // días; demo siempre (marcado como demo en la tarjeta); el resto
    // dentro del rango y nunca ya pasado.
    const esDemo = esDemoAsistente(item);
    // Con fecha pedida (hoy/finde), los lugares permanentes solo entran
    // si se pidió una categoría de lugar (museos, parques...): si no,
    // inflarían el conteo de "hoy" con 155 lugares.
    if (item._esLugar && consulta.fecha &&
        !['museum', 'park', 'art_gallery', 'monument', 'library', 'bowling_alley', 'unidad_deportiva'].includes(consulta.categoria) && !(consulta.amenidades||[]).length) continue;
    if (!item._esLugar && !esDemo) {
      if (item._esTour) {
        // Tour recurrente por días: cae si algún día del rango es salida.
        const cursor = new Date(`${desde}T12:00:00`);
        const fin = new Date(`${hasta === '9999-12-31' ? claveFechaAsistente(new Date(hoy.getTime() + 7 * 86400000)) : hasta}T12:00:00`);
        const fechas = [];
        while (cursor <= fin && fechas.length < 62) { fechas.push(new Date(cursor)); cursor.setDate(cursor.getDate() + 1); }
        if (!tourCaeEnFechas(item, consulta.fecha ? fechas : [])) continue;
      } else if (item._esBazar && Array.isArray(item.dias) && item.dias.length && !item.start_date) {
        const dias = item.dias.map(normalizarTextoAsistente);
        let cae = false;
        const cursor = new Date(`${desde}T12:00:00`);
        const fin = new Date(`${hasta === '9999-12-31' ? claveFechaAsistente(new Date(hoy.getTime() + 7 * 86400000)) : hasta}T12:00:00`);
        while (cursor <= fin && !cae) {
          cae = dias.includes(nombresDias[cursor.getDay()]);
          cursor.setDate(cursor.getDate() + 1);
        }
        if (!cae) continue;
      } else if (item.start_date) {
        if (item.start_date < desde || item.start_date > hasta) continue;
      } else if (consulta.fecha) {
        continue; // sin fecha publicada no se promete para hoy/finde
      }
    }
    if (!coincideCategoriaAsistente(item, consulta.categoria)) continue;
    if ((consulta.amenidades || []).some((clave) => !tieneAmenidad(item, clave))) continue; // v25
    if (consulta.familia && !esFamiliarAsistente(item)) continue;
    if (consulta.gratis && !esGratisAsistente(item)) continue;
    if (consulta.termino) {
      const texto = textoBuscableAsistente(item);
      const palabras = consulta.termino.split(/\s+/).filter((p) => p.length > 2);
      if (palabras.length && !palabras.every((p) => texto.includes(p))) continue;
    }
    let distanciaKm = null;
    if (consulta.cerca) {
      const coords = coordsAsistente(item);
      if (!coords || !ubicacion) continue;
      distanciaKm = distanciaKmAsistente(ubicacion, coords);
      if (distanciaKm > 5) continue;
    } else if (ubicacion) {
      const coords = coordsAsistente(item);
      if (coords) distanciaKm = distanciaKmAsistente(ubicacion, coords);
    }
    vistos.add(clave);
    resultados.push({ item, distanciaKm });
  }
  const prefiereLugares = ['museum', 'park', 'art_gallery', 'monument', 'library', 'bowling_alley', 'unidad_deportiva'].includes(consulta.categoria) || (consulta.amenidades || []).length > 0;
  /* Inicio de ranking de GoyGo (v28) */
  const hoyClave = claveFechaAsistente(hoy);
  const finde = rangoFechaAsistente('finde', hoy);
  const puntuar = (r) => {
    const item = r.item;
    let puntos = 0;
    if (item.is_sponsored) puntos += 8;
    if (item.start_date === hoyClave) puntos += 70;
    else if (item.start_date && item.start_date >= finde[0] && item.start_date <= finde[1]) puntos += 45;
    else if (item.start_date) {
      const dias = Math.max(0, (new Date(`${item.start_date}T12:00:00`) - hoy) / 86400000);
      puntos += Math.max(0, 35 - dias);
    }
    if (prefiereLugares && item._esLugar) puntos += 35;
    if (consulta.categoria && coincideCategoriaAsistente(item, consulta.categoria)) puntos += 30;
    if (esGratisAsistente(item)) puntos += consulta.gratis || consulta.presupuesto === 'gratis' ? 35 : 8;
    puntos += (consulta.amenidades || []).filter((clave) => tieneAmenidad(item, clave)).length * 25;
    puntos += Math.min(12, amenidadesVerificadas(item).length * 2);
    if (Number.isFinite(r.distanciaKm)) puntos += Math.max(0, 45 - r.distanciaKm * 4);
    if (item.image_url) puntos += 3;
    return puntos;
  };
  for (const resultado of resultados) resultado.puntuacion = puntuar(resultado);
  resultados.sort((a, b) => b.puntuacion - a.puntuacion ||
    String(a.item.start_date || '9999-12-31').localeCompare(String(b.item.start_date || '9999-12-31')) ||
    String(a.item.name || '').localeCompare(String(b.item.name || '')));
  /* Fin de ranking de GoyGo (v28) */
  return { resultados: resultados.slice(0, limite), total: resultados.length };
}
/* Fin de buscarResultadosAsistente */

/* Inicio de urlPerfectDayAsistente */
/* Enlace relativo a perfectday/ con prellenado: desde, fecha, interés/
   categoría y los ids mostrados, para que Perfect Day arranque con eso
   (rutas relativas: Laragon /2d2.0/, GitHub /cintia/ y Vercel). */
export function urlPerfectDayAsistente(consulta, resultados, base = 'perfectday/') {
  const params = new URLSearchParams();
  params.set('desde', 'asistente');
  if (consulta?.fecha) params.set('fecha', consulta.fecha);
  if (consulta?.categoria) params.set('interes', consulta.categoria);
  if (consulta?.con) params.set('con', consulta.con);
  else if (consulta?.familia) params.set('con', 'familia');
  if (consulta?.presupuesto) params.set('presupuesto', consulta.presupuesto);
  else if (consulta?.gratis) params.set('presupuesto', 'gratis');
  if (consulta?.ciudad) params.set('ciudad', consulta.ciudad);
  if (consulta?.cerca) params.set('cerca', '1');
  if (consulta?.amenidades?.length) params.set('amenidades', consulta.amenidades.join(','));
  const ids = (resultados || []).map((r) => r.item?.id).filter(Boolean).slice(0, 8);
  if (ids.length) params.set('ids', ids.join(','));
  return `${base}?${params.toString()}`;
}
/* Fin de urlPerfectDayAsistente */

/* ---------- Interfaz: burbuja + panel guiado ---------- */
let contextoAsistente = null;
let asistenteIniciado = false;
let planEnCurso = null; // { fecha } mientras se arma un plan por botones

/* Inicio de elementosAsistente */
function elementosAsistente() {
  return {
    burbuja: document.getElementById('asistenteBurbuja'),
    saludo: document.getElementById('asistenteSaludo'),
    panel: document.getElementById('asistentePanel'),
    mensajes: document.getElementById('asistenteMensajes'),
    entrada: document.getElementById('asistenteEntrada'),
  };
}
/* Fin de elementosAsistente */

/* Inicio de asistenteAbierto */
export function asistenteAbierto() {
  return !!document.getElementById('asistentePanel')?.classList.contains('open');
}
/* Fin de asistenteAbierto */

/* Inicio de cerrarAsistente */
export function cerrarAsistente() {
  const { panel, burbuja } = elementosAsistente();
  panel?.classList.remove('open');
  burbuja?.setAttribute('aria-expanded', 'false');
}
/* Fin de cerrarAsistente */

/* Inicio de desplazarMensajesAsistente */
function desplazarMensajesAsistente() {
  const { mensajes } = elementosAsistente();
  if (mensajes) mensajes.scrollTop = mensajes.scrollHeight;
}
/* Fin de desplazarMensajesAsistente */

/* Inicio de mensajeBotAsistente */
function mensajeBotAsistente(html) {
  const { mensajes } = elementosAsistente();
  if (!mensajes) return null;
  const el = document.createElement('div');
  el.className = 'asistente-msg asistente-msg-bot';
  el.innerHTML = html;
  mensajes.appendChild(el);
  desplazarMensajesAsistente();
  return el;
}
/* Fin de mensajeBotAsistente */

/* Inicio de mensajeUsuarioAsistente */
function mensajeUsuarioAsistente(texto) {
  const { mensajes } = elementosAsistente();
  if (!mensajes) return;
  const el = document.createElement('div');
  el.className = 'asistente-msg asistente-msg-usuario';
  el.textContent = texto;
  mensajes.appendChild(el);
  desplazarMensajesAsistente();
}
/* Fin de mensajeUsuarioAsistente */

/* Inicio de botonesAsistente */
/* Fila de botones/chips del flujo guiado. Cada botón: { etiqueta,
   icono?, accion } donde accion es una función. */
function botonesAsistente(botones) {
  const { mensajes } = elementosAsistente();
  if (!mensajes) return;
  const fila = document.createElement('div');
  fila.className = 'asistente-chips';
  for (const boton of botones) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'asistente-chip' + (boton.destacado ? ' destacado' : '');
    el.innerHTML = `${boton.icono ? `<span class="ms" aria-hidden="true">${escaparHtmlAsistente(boton.icono)}</span>` : ''}${escaparHtmlAsistente(boton.etiqueta)}`;
    el.addEventListener('click', () => boton.accion());
    fila.appendChild(el);
  }
  mensajes.appendChild(fila);
  desplazarMensajesAsistente();
}
/* Fin de botonesAsistente */

/* Inicio de chipsExplorarAsistente */
function chipsExplorarAsistente() {
  const pedir = (etiqueta, texto) => ({
    etiqueta,
    accion: () => { mensajeUsuarioAsistente(etiqueta); responderConsultaAsistente(texto); },
  });
  botonesAsistente([
    pedir('Hoy', 'hoy'),
    pedir('Fin de semana', 'fin de semana'),
    pedir('Conciertos', 'conciertos'),
    pedir('Museos', 'museos'),
    pedir('Bazares', 'bazares'),
    pedir('Carreras', 'carreras'),
    pedir('Comer', 'comer'),
    pedir('Gratis', 'gratis'),
    pedir('Niños y familia', 'niños familia'),
    pedir('Cerca de mí', 'cerca de mí'),
    pedir('Parque con asadores', 'parque con asadores'),
    pedir('Pista para correr', 'pista para correr'),
    pedir('Unidades deportivas', 'unidades deportivas'),
    { etiqueta: 'Planear un viaje', icono: 'favorite', destacado: true, accion: () => flujoPlanearAsistente() },
  ]);
}
/* Fin de chipsExplorarAsistente */

/* Inicio de flujoPlanearAsistente (v26) */
/* Planear = armar tu Perfect Day conversando: cuándo, con quién y
   presupuesto alimentan el cuestionario (pasos 1, 2 y 3) y el interés
   el paso 4. Con eso se buscan datos reales y el botón final abre
   Perfect Day ya prellenado con todo lo respondido aquí. */
function flujoPlanearAsistente() {
  mensajeUsuarioAsistente('Planear un viaje');
  planEnCurso = { fecha: null, con: null, presupuesto: null };
  mensajeBotAsistente('¡Va! ¿Cuándo quieres salir?');
  const interes = (nombre, texto) => ({
    etiqueta: nombre,
    accion: () => {
      mensajeUsuarioAsistente(nombre);
      const consulta = interpretarConsulta(texto);
      consulta.fecha = planEnCurso?.fecha || consulta.fecha;
      consulta.con = planEnCurso?.con || consulta.con;
      consulta.presupuesto = planEnCurso?.presupuesto || consulta.presupuesto;
      if (consulta.presupuesto === 'gratis') consulta.gratis = true;
      if (consulta.con === 'familia') consulta.familia = true;
      consulta.intencion = 'planear';
      planEnCurso = null;
      mostrarResultadosAsistente(consulta);
    },
  });
  const preguntarInteres = () => {
    mensajeBotAsistente('¿Qué te late más?');
    botonesAsistente([
      interes('Conciertos', 'conciertos'),
      interes('Museos', 'museos'),
      interes('Bazares', 'bazares'),
      interes('Comer', 'comer'),
      interes('Parques', 'parques'),
      interes('De todo un poco', ''),
    ]);
  };
  const presupuesto = (etiqueta, valor) => ({
    etiqueta,
    accion: () => {
      mensajeUsuarioAsistente(etiqueta);
      planEnCurso.presupuesto = valor;
      preguntarInteres();
    },
  });
  const preguntarPresupuesto = () => {
    mensajeBotAsistente('¿Cuál es tu presupuesto por persona?');
    botonesAsistente([
      presupuesto('Gratis', 'gratis'),
      presupuesto('Económico · hasta $300', '300'),
      presupuesto('Moderado · hasta $700', '700'),
      presupuesto('Premium · hasta $1,500', '1500'),
      presupuesto('Sin límite', 'sin-limite'),
    ]);
  };
  const conQuien = (etiqueta, valor) => ({
    etiqueta,
    accion: () => {
      mensajeUsuarioAsistente(etiqueta);
      planEnCurso.con = valor;
      preguntarPresupuesto();
    },
  });
  const cuando = (etiqueta, fecha) => ({
    etiqueta,
    accion: () => {
      mensajeUsuarioAsistente(etiqueta);
      planEnCurso.fecha = fecha;
      mensajeBotAsistente('¿Con quién vas?');
      botonesAsistente([
        conQuien('Solo yo', 'solo'),
        conQuien('En pareja', 'pareja'),
        conQuien('En familia', 'familia'),
      ]);
    },
  });
  botonesAsistente([
    cuando('Hoy', 'hoy'),
    cuando('Mañana', 'manana'),
    cuando('Fin de semana', 'finde'),
    cuando('Próximos 7 días', '7dias'),
  ]);
}
/* Fin de flujoPlanearAsistente (v26) */

/* Inicio de tarjetaResultadoAsistente */
function tarjetaResultadoAsistente(resultado) {
  const item = resultado.item;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'asistente-resultado';
  const imagen = item.image_url && /^https?:\/\//.test(item.image_url) &&
    !/instagram|cdninstagram|fbcdn\.net/.test(item.image_url) ? item.image_url : '';
  const meta = [
    item._esTour && (item.days || []).length ? `${(item.days || []).join(', ')}${item.start_time ? ` · ${item.start_time}` : ''}` :
    item.start_date && !item._esLugar ? `${item.start_date}${item.start_time ? ` · ${item.start_time}` : ''}` : '',
    item.venue_name || item.venue_city || '',
    resultado.distanciaKm !== null && resultado.distanciaKm !== undefined
      ? `a ${resultado.distanciaKm < 1 ? `${Math.round(resultado.distanciaKm * 1000)} m` : `${resultado.distanciaKm.toFixed(1)} km`}` : '',
  ].filter(Boolean).join(' · ');
  boton.innerHTML = `
    <span class="asistente-resultado-media" style="background:${escaparHtmlAsistente(item.color || '#1D6A5E')}22">
      ${imagen ? `<img src="${escaparHtmlAsistente(imagen)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
        : iconoPinCategoriaHTML(catOf(item.category))}
    </span>
    <span class="asistente-resultado-texto">
      <b>${escaparHtmlAsistente(item.name || item.title || '')}</b>
      <small>${escaparHtmlAsistente(meta)}</small>
      <span class="asistente-resultado-badges">
        ${item.is_sponsored ? '<span class="badge sponsored">Patrocinado</span>' : ''}
        ${item._esTour ? `<span class="badge" style="background:${esTourGratis(item) ? '#D1FAE5;color:#065F46' : '#FEF8E7;color:#854D0E'}">${escaparHtmlAsistente(etiquetaPrecioTour(item))}</span>` : ''}
        ${esDemoAsistente(item) ? '<span class="badge" style="background:#FEF3C7;color:#92400E">Demo</span>' : ''}
        ${amenidadesVerificadas(item).map((a) => `<span class="badge" style="background:#E6F2F0;color:#145247">${escaparHtmlAsistente(a.etiqueta)}</span>`).join('')}
      </span>
    </span>
    <span class="ms asistente-resultado-flecha" aria-hidden="true">chevron_right</span>`;
  boton.addEventListener('click', () => {
    cerrarAsistente();
    contextoAsistente?.abrirItem?.(item);
  });
  return boton;
}
/* Fin de tarjetaResultadoAsistente */

/* Inicio de mostrarResultadosAsistente */
function mostrarResultadosAsistente(consulta) {
  const datos = contextoAsistente?.obtenerDatos?.() || {};
  const ubicacion = contextoAsistente?.obtenerUbicacion?.() || null;
  if (consulta.cerca && !ubicacion) {
    mensajeBotAsistente('Necesito tu ubicación. Te abro el mapa a 5 km de ti.');
    cerrarAsistente();
    contextoAsistente?.buscarCercaDeMi?.();
    return;
  }
  const { resultados, total } = buscarResultadosAsistente(datos, consulta, { ubicacion });
  if (!resultados.length) {
    // Sin inventar: se dice que no hay datos para eso y se sugiere.
    const que = consulta.categoria === 'escapadas'
      ? 'Por ahora no hay escapadas disponibles. Te muestro otras opciones:'
      : consulta.categoria === 'comer'
        ? 'Por ahora no hay opciones de Gastronomía. Te muestro otras opciones:'
        : (consulta.amenidades || []).length
          ? 'No encontré lugares con eso confirmado. Prueba estas opciones:'
          : 'No encontré eso para esa fecha. Mira estas alternativas:';
    mensajeBotAsistente(que);
    /* Inicio de alternativas de GoyGo (v28): relaja fecha/categoría
       una sola vez para no dejar al usuario sin salida. */
    const alternativa = buscarResultadosAsistente(datos,
      { ...consulta, fecha: consulta.fecha === 'hoy' ? '7dias' : null, categoria: null, termino: '', gratis: false },
      { ubicacion, limite: 4 });
    if (alternativa.resultados.length) {
      const { mensajes } = elementosAsistente();
      const listaAlt = document.createElement('div');
      listaAlt.className = 'asistente-resultados';
      for (const resultado of alternativa.resultados) listaAlt.appendChild(tarjetaResultadoAsistente(resultado));
      mensajes?.appendChild(listaAlt);
    }
    /* Fin de alternativas de GoyGo (v28) */
    chipsExplorarAsistente();
    return;
  }
  const etiquetaFecha = { hoy: 'hoy', manana: 'mañana', finde: 'este fin de semana', '7dias': 'en los próximos 7 días', mes: 'este mes' }[consulta.fecha] || 'próximamente';
  mensajeBotAsistente(
    `<b>${total}</b> ${total === 1 ? 'opción' : 'opciones'} ${consulta.cerca ? 'cerca de ti' : etiquetaFecha}${consulta.gratis ? ' gratis' : ''}. Toca una:`);
  const { mensajes } = elementosAsistente();
  const lista = document.createElement('div');
  lista.className = 'asistente-resultados';
  for (const resultado of resultados) lista.appendChild(tarjetaResultadoAsistente(resultado));
  mensajes?.appendChild(lista);
  // Siguiente paso natural (v26): armar el Perfect Day con esto, ya
  // prellenado con fecha, con quién, presupuesto e intereses. Si ya
  // estamos dentro de Perfect Day, se aplica al cuestionario en sitio
  // en vez de navegar: una sola experiencia, no dos islas.
  mensajeBotAsistente('¿Te late? Lo llevo a tu <b>Perfect Day</b>.');
  const acciones = document.createElement('div');
  acciones.className = 'asistente-acciones';
  if (typeof contextoAsistente?.aplicarAPerfectDay === 'function') {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'asistente-plan-btn';
    boton.innerHTML = '<span class="ms" aria-hidden="true">favorite</span>Armar mi Perfect Day con esto';
    boton.addEventListener('click', () => {
      cerrarAsistente();
      contextoAsistente.aplicarAPerfectDay(consulta, resultados);
    });
    acciones.appendChild(boton);
  } else {
    const enlace = document.createElement('a');
    enlace.className = 'asistente-plan-btn';
    enlace.href = urlPerfectDayAsistente(consulta, resultados, contextoAsistente?.basePerfectDay || 'perfectday/');
    enlace.innerHTML = '<span class="ms" aria-hidden="true">favorite</span>Armar mi Perfect Day con esto';
    acciones.appendChild(enlace);
  }
  mensajes?.appendChild(acciones);
  desplazarMensajesAsistente();
  chipsExplorarAsistente();
}
/* Fin de mostrarResultadosAsistente */

/* Inicio de responderConsultaAsistente */
function responderConsultaAsistente(texto) {
  const consulta = interpretarConsulta(texto);
  if (consulta.intencion === 'planear' && !consulta.categoria && !consulta.fecha) {
    planEnCurso = { fecha: null };
    mensajeBotAsistente('¡Va! ¿Cuándo quieres salir?');
    const cuando = (etiqueta, fecha) => ({
      etiqueta,
      accion: () => {
        mensajeUsuarioAsistente(etiqueta);
        consulta.fecha = fecha;
        consulta.intencion = 'planear';
        mostrarResultadosAsistente(consulta);
      },
    });
    botonesAsistente([cuando('Hoy', 'hoy'), cuando('Mañana', 'manana'), cuando('Fin de semana', 'finde')]);
    return;
  }
  if (!consulta.categoria && !consulta.fecha && !consulta.familia &&
      !consulta.gratis && !consulta.cerca && !consulta.termino) {
    mensajeBotAsistente('No te entendí bien. Elige una opción:');
    chipsExplorarAsistente();
    return;
  }
  mostrarResultadosAsistente(consulta);
}
/* Fin de responderConsultaAsistente */

/* Inicio de abrirAsistente */
export function abrirAsistente() {
  const { panel, burbuja, saludo, mensajes, entrada } = elementosAsistente();
  if (!panel) return;
  contextoAsistente?.cerrarOtrosPaneles?.('asistente');
  if (saludo) saludo.hidden = true;
  panel.classList.add('open');
  burbuja?.setAttribute('aria-expanded', 'true');
  if (mensajes && !mensajes.childElementCount) {
    mensajeBotAsistente('¡Hola! Soy <b>GoyGo</b> 👋 ¿Quieres <b>explorar</b> o <b>planear tu Perfect Day</b>?');
    botonesAsistente([
      { etiqueta: 'Explorar', icono: 'explore', destacado: true, accion: () => {
          mensajeUsuarioAsistente('Explorar');
          mensajeBotAsistente('Elige una opción o escríbeme qué buscas.');
          chipsExplorarAsistente();
        } },
      { etiqueta: 'Planear un viaje', icono: 'favorite', accion: () => flujoPlanearAsistente() },
    ]);
  }
  desplazarMensajesAsistente();
  // En celular no se fuerza el teclado al abrir; en escritorio sí ayuda.
  if (window.innerWidth >= 768) entrada?.focus({ preventScroll: true });
}
/* Fin de abrirAsistente */

/* Inicio de iniciarAsistente */
/* contexto: { obtenerDatos, obtenerUbicacion, abrirItem,
   buscarCercaDeMi, cerrarOtrosPaneles } — lo pasa js/app.js.
   La burbuja cerrada no captura gestos del mapa: solo el avatar y el
   saludo (con su X) reciben toques; el panel cerrado va con
   pointer-events:none en CSS. */
export function iniciarAsistente(contexto) {
  contextoAsistente = contexto;
  if (asistenteIniciado) return;
  asistenteIniciado = true;
  const { burbuja, saludo, entrada } = elementosAsistente();
  burbuja?.addEventListener('click', () => {
    if (asistenteAbierto()) cerrarAsistente();
    else abrirAsistente();
  });
  document.getElementById('asistenteSaludoCerrar')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (saludo) saludo.hidden = true;
    try { sessionStorage.setItem('2dtoday_asistente_saludo_cerrado', '1'); } catch (err) {}
  });
  try {
    if (saludo && sessionStorage.getItem('2dtoday_asistente_saludo_cerrado') === '1') saludo.hidden = true;
  } catch (err) {}
  document.getElementById('asistenteCerrar')?.addEventListener('click', cerrarAsistente);
  document.getElementById('asistenteSaludoTexto')?.addEventListener('click', () => {
    if (asistenteAbierto()) cerrarAsistente();
    else abrirAsistente();
  });
  const enviar = () => {
    const texto = entrada?.value.trim();
    if (!texto) return;
    entrada.value = '';
    mensajeUsuarioAsistente(texto);
    responderConsultaAsistente(texto);
  };
  document.getElementById('asistenteEnviar')?.addEventListener('click', enviar);
  entrada?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); enviar(); }
  });
}
/* Fin de iniciarAsistente */
