/* itinerario.js — motor compartido de itinerarios 2DTODAY (v30).
   Lo usan Perfect Day, Escapaditas y GoyGo: un solo criterio para
   elegir actividades reales por día, sin demos y sin inventar
   precios ni horas. Las horas de lugares permanentes son
   "hora sugerida" del plan, nunca horario publicado del lugar. */

/* Inicio de esDemoItinerario */
/* Demo/ejemplo: visible en el mapa marcado, jamás plan real. */
export function esDemoItinerario(item) {
  if (!item) return true;
  if (item.demo === true || item.is_template === true) return true;
  const texto = `${item.route_status || ''} ${item.id || ''} ${item.name || item.title || ''} ${item.summary || ''}`.toLowerCase();
  return /\bdemo\b|ejemplo|no acudir/.test(texto);
}
/* Fin de esDemoItinerario */

/* Inicio de normalizarItinerario */
function normalizarItinerario(valor) {
  return String(valor || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}
/* Fin de normalizarItinerario */

/* Inicio de coordsItinerario */
function coordsItinerario(item) {
  const lat = Number(item?.latitude ?? item?.lat);
  const lng = Number(item?.longitude ?? item?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 14 || lat > 33 || lng < -119 || lng > -86) return null;
  if (String(item?.latitude ?? item?.lat ?? '').trim() === '') return null;
  return { lat, lng };
}
/* Fin de coordsItinerario */

/* Inicio de distanciaKmItinerario */
export function distanciaKmItinerario(a, b) {
  if (!a || !b) return null;
  const rad = (g) => g * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
/* Fin de distanciaKmItinerario */

/* Inicio de precioPublicadoItem */
/* Solo precio publicado en los datos: 0 = gratis, número = monto,
   vacío/ausente = null (sin publicar, nunca se inventa). */
export function precioPublicadoItem(item) {
  if (!item) return null;
  const cuota = item.amenidades?.cuota_recuperacion || item.amenities?.cuota_recuperacion;
  const crudos = [item.price, item.precio, item.ticket_price, item.costo,
    cuota && cuota.cobra === true ? cuota.monto : undefined,
    cuota && cuota.cobra === false ? 0 : undefined];
  for (const crudo of crudos) {
    if (crudo === null || crudo === undefined || crudo === '') continue;
    if (typeof crudo === 'string' && /gratis|gratuito|sin costo/i.test(crudo)) return 0;
    const numero = Number(String(crudo).replace(/[^0-9.]/g, ''));
    if (Number.isFinite(numero)) return numero;
  }
  const texto = normalizarItinerario(`${item.summary || ''} ${item.description || ''}`);
  if (/entrada gratuita|acceso gratuito|evento gratuito|gratis/.test(texto)) return 0;
  return null;
}
/* Fin de precioPublicadoItem */

/* Inicio de etiquetaPrecioItinerario */
export function etiquetaPrecioItinerario(precio) {
  if (precio === null || precio === undefined) return 'Precio sin publicar';
  if (precio === 0) return 'Gratis';
  return `$${precio.toLocaleString('es-MX')} MXN`;
}
/* Fin de etiquetaPrecioItinerario */

/* Preferencias del viaje -> categorías/intereses que las cumplen. */
export const PREFERENCIAS_VIAJE = [
  { clave: 'fotografia', etiqueta: 'Fotografía', icono: 'photo_camera', categorias: ['monument', 'park', 'art_gallery', 'museum'] },
  { clave: 'pausado', etiqueta: 'Viaje pausado', icono: 'self_improvement', categorias: ['park', 'library', 'museum', 'art_gallery'] },
  { clave: 'comida', etiqueta: 'Comida y gastronomía', icono: 'restaurant', categorias: ['rutas_comida', 'gastronomia'] },
  { clave: 'aventura', etiqueta: 'Aventura', icono: 'hiking', categorias: ['park', 'unidad_deportiva', 'amusement_park', 'zoo', 'stadium'] },
  { clave: 'popular', etiqueta: 'Popular', icono: 'local_fire_department', categorias: ['events', 'museum', 'monument', 'stadium'] },
  { clave: 'cultura', etiqueta: 'Cultura e historia', icono: 'account_balance', categorias: ['museum', 'monument', 'art_gallery', 'theatre', 'library'] },
  { clave: 'gratis', etiqueta: 'Gratis', icono: 'savings', categorias: [] },
  { clave: 'familia', etiqueta: 'Familia y niños', icono: 'family_restroom', categorias: ['park', 'zoo', 'aquarium', 'amusement_park', 'museum'] },
  { clave: 'musica', etiqueta: 'Música y conciertos', icono: 'music_note', categorias: ['events'] },
  { clave: 'noche', etiqueta: 'Vida nocturna', icono: 'nightlife', categorias: ['theatre', 'movie_theater', 'bowling_alley', 'events'] },
];

/* Inicio de poolItinerario */
function poolItinerario(datos) {
  return [
    ...(datos?.eventos || []).map((x) => ({ ...x, _tipo: 'evento' })),
    ...(datos?.lugares || []).map((x) => ({ ...x, _tipo: 'lugar', _esLugar: true })),
    ...(datos?.carreras || []).map((x) => ({ ...x, _tipo: 'carrera', category: x.category || 'carrera' })),
    ...(datos?.bazares || []).map((x) => ({ ...x, _tipo: 'bazar', category: 'bazar' })),
    ...(datos?.escapadas || []).filter((x) => x.active !== false && x.is_sponsored === true)
      .map((x) => ({ ...x, _tipo: 'escapada', category: x.category || 'escapada' })),
    ...(datos?.tours || datos?.tour || []).filter((x) => x.active !== false)
      .map((x) => ({ ...x, _tipo: 'tour', category: 'tour' })),
    ...(datos?.rutasComida || []).filter((x) => x.active !== false)
      .map((x) => ({ ...x, _tipo: 'gastronomia', category: 'rutas_comida' })),
  ];
}
/* Fin de poolItinerario */

/* Inicio de claveFechaItinerario */
export function claveFechaItinerario(fecha) {
  const d = fecha instanceof Date ? fecha : new Date(`${fecha}T12:00:00`);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/* Fin de claveFechaItinerario */

/* Inicio de sumarDiasItinerario */
export function sumarDiasItinerario(clave, dias) {
  const d = new Date(`${clave}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return claveFechaItinerario(d);
}
/* Fin de sumarDiasItinerario */

const DIAS_SEMANA_IT = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

/* Inicio de caeEnDiaItinerario */
/* Elegibilidad por día: fechado solo en su fecha y nunca pasado;
   lugar permanente cualquier día; tour/bazar recurrente por días. */
function caeEnDiaItinerario(item, claveDia, hoyClave) {
  if (claveDia < hoyClave) return false;
  if (item._esLugar) return true;
  const dias = item.days || item.dias;
  if (Array.isArray(dias) && dias.length && !item.start_date) {
    const diaSemana = DIAS_SEMANA_IT[new Date(`${claveDia}T12:00:00`).getDay()];
    return dias.map(normalizarItinerario).includes(diaSemana);
  }
  if (item.start_date) {
    const fin = item.end_date || item.start_date;
    return claveDia >= item.start_date && claveDia <= fin && item.start_date >= hoyClave || claveDia === item.start_date && claveDia >= hoyClave;
  }
  return item._tipo === 'escapada' || item._tipo === 'gastronomia';
}
/* Fin de caeEnDiaItinerario */

/* Inicio de puntuarItinerario */
function puntuarItinerario(item, opciones, distanciaKm) {
  let puntos = 0;
  const preferencias = opciones.preferencias || [];
  for (const clave of preferencias) {
    const pref = PREFERENCIAS_VIAJE.find((p) => p.clave === clave);
    if (pref?.categorias.includes(item.category)) puntos += 28;
    if (clave === 'gratis' && precioPublicadoItem(item) === 0) puntos += 35;
    if (clave === 'comida' && /taco|torta|birria|comida|restaurante|gastronom/.test(normalizarItinerario(`${item.name} ${item.summary || ''}`))) puntos += 18;
    if (clave === 'musica' && /concierto|musica|festival/.test(normalizarItinerario(`${item.name} ${item.categoryLabel || ''}`))) puntos += 22;
    if (clave === 'popular' && item.image_url) puntos += 8;
  }
  if (Number.isFinite(distanciaKm)) puntos += Math.max(0, 55 - distanciaKm * 7);
  if (!item._esLugar) puntos += 34; // evento de esa fecha manda
  if (item._tipo === 'tour') puntos += precioPublicadoItem(item) === 0 ? 26 : 14;
  if (item.is_sponsored) puntos += 6; // sugerencia ligera, como pidió Alan
  if (opciones.con === 'familia') {
    const aud = item.audience || {};
    puntos += aud.kids || aud.bebes ? 24 : -8;
  }
  if (opciones.con === 'pareja' && ['art_gallery', 'museum', 'theatre', 'park'].includes(item.category)) puntos += 12;
  if (opciones.presupuesto === 'gratis') puntos += precioPublicadoItem(item) === 0 ? 30 : -14;
  else if (opciones.presupuesto === '300') puntos += precioPublicadoItem(item) === 0 ? 16 : 0;
  if (item.image_url) puntos += 3;
  return puntos;
}
/* Fin de puntuarItinerario */

const FRANJAS_IT = [
  { franja: 'Mañana', horaSugerida: '10:00' },
  { franja: 'Mediodía', horaSugerida: '13:00' },
  { franja: 'Tarde', horaSugerida: '16:30' },
  { franja: 'Noche', horaSugerida: '19:30' },
];

/* Inicio de franjaDeHoraItinerario */
function franjaDeHoraItinerario(hora) {
  const h = Number(String(hora || '').slice(0, 2));
  if (!Number.isFinite(h) || !hora) return null;
  if (h < 12) return 'Mañana';
  if (h < 15) return 'Mediodía';
  if (h < 19) return 'Tarde';
  return 'Noche';
}
/* Fin de franjaDeHoraItinerario */

/* Inicio de generarItinerario */
/* opciones: { destino:{nombre,lat,lng,ciudad}, inicio:'YYYY-MM-DD',
   dias:2 | fin:'YYYY-MM-DD', preferencias:[], con, presupuesto,
   actividadesPorDia:4, hoy:Date, excluirIds:[], idsPreferidos:[] }
   Devuelve días con actividades reales; nunca demo ni pasado. */
export function generarItinerario(datos, opciones = {}) {
  const hoyClave = claveFechaItinerario(opciones.hoy || new Date());
  const inicio = opciones.inicio && opciones.inicio >= hoyClave ? opciones.inicio : hoyClave;
  let dias = Number(opciones.dias) || 0;
  if (!dias && opciones.fin) {
    dias = Math.round((new Date(`${opciones.fin}T12:00:00`) - new Date(`${inicio}T12:00:00`)) / 86400000) + 1;
  }
  dias = Math.min(14, Math.max(1, dias || 1));
  const porDia = Math.min(6, Math.max(1, Number(opciones.actividadesPorDia) || 4));
  const destino = opciones.destino || { nombre: 'Guadalajara', lat: 20.6767, lng: -103.3475 };
  const excluidos = new Set((opciones.excluirIds || []).map(String));
  const preferidos = new Set((opciones.idsPreferidos || []).map(String));
  const pool = poolItinerario(datos).filter((item) =>
    item && (item.name || item.title) && !esDemoItinerario(item) &&
    !excluidos.has(String(item.id ?? item.name)) && coordsItinerario(item));
  const usados = new Set();
  const diasSalida = [];

  for (let indiceDia = 0; indiceDia < dias; indiceDia += 1) {
    const fecha = sumarDiasItinerario(inicio, indiceDia);
    const candidatos = [];
    const vistosNombre = new Set();
    for (const item of pool) {
      const id = String(item.id ?? item.name);
      if (usados.has(id)) continue;
      const claveNombre = `${normalizarItinerario(item.name || item.title)}|${item._esLugar ? 'lugar' : item.start_date || ''}`;
      if (vistosNombre.has(claveNombre)) continue;
      if (!caeEnDiaItinerario(item, fecha, hoyClave)) continue;
      vistosNombre.add(claveNombre);
      const coords = coordsItinerario(item);
      const distanciaKm = distanciaKmItinerario(destino, coords);
      let puntos = puntuarItinerario(item, opciones, distanciaKm);
      if (preferidos.has(id)) puntos += 45;
      // Ciudad destino: cercanía manda, pero no se excluye Jalisco.
      if (destino.ciudad && normalizarItinerario(item.venue_city) === normalizarItinerario(destino.ciudad)) puntos += 16;
      candidatos.push({ item, coords, distanciaKm, puntos });
    }
    candidatos.sort((a, b) => b.puntos - a.puntos || (a.distanciaKm ?? 999) - (b.distanciaKm ?? 999));
    // Diversidad: máximo 2 por categoría al armar el día.
    const elegidos = [];
    const porCategoria = {};
    for (const c of candidatos) {
      if (elegidos.length >= porDia) break;
      const cat = c.item.category || 'events';
      if ((porCategoria[cat] || 0) >= 2) continue;
      porCategoria[cat] = (porCategoria[cat] || 0) + 1;
      elegidos.push(c);
    }
    for (const c of candidatos) {
      if (elegidos.length >= porDia) break;
      if (!elegidos.includes(c)) elegidos.push(c);
    }
    // Orden del día: eventos por su hora publicada; lugares rellenan
    // franjas libres con hora sugerida (etiquetada como sugerida).
    const actividades = elegidos.map((c) => {
      usados.add(String(c.item.id ?? c.item.name));
      const horaPublicada = c.item._esLugar ? '' :
        (c.item.start_time && c.item.start_time !== '00:00' ? c.item.start_time : '');
      return {
        item: c.item,
        coords: c.coords,
        distanciaKm: c.distanciaKm,
        precio: precioPublicadoItem(c.item),
        horaPublicada,
        horaSugerida: '',
        franja: franjaDeHoraItinerario(horaPublicada) || '',
        motivo: motivoItinerario(c, opciones),
      };
    });
    const franjasUsadas = new Set(actividades.map((a) => a.franja).filter(Boolean));
    for (const actividad of actividades) {
      if (actividad.franja) continue;
      const libre = FRANJAS_IT.find((f) => !franjasUsadas.has(f.franja)) || FRANJAS_IT[actividades.indexOf(actividad) % FRANJAS_IT.length];
      actividad.franja = libre.franja;
      actividad.horaSugerida = libre.horaSugerida;
      franjasUsadas.add(libre.franja);
    }
    actividades.sort((a, b) =>
      String(a.horaPublicada || a.horaSugerida).localeCompare(String(b.horaPublicada || b.horaSugerida)));
    diasSalida.push({ fecha, actividades });
  }

  const itinerario = {
    destino,
    inicio,
    fin: sumarDiasItinerario(inicio, dias - 1),
    dias: diasSalida,
    preferencias: opciones.preferencias || [],
    con: opciones.con || null,
    presupuesto: opciones.presupuesto || null,
    generadoEn: new Date().toISOString(),
  };
  itinerario.gastos = resumenGastosItinerario(itinerario);
  return itinerario;
}
/* Fin de generarItinerario */

/* Inicio de motivoItinerario */
function motivoItinerario(candidato, opciones) {
  const partes = [];
  if (Number.isFinite(candidato.distanciaKm)) {
    partes.push(candidato.distanciaKm < 1
      ? `a ${Math.max(50, Math.round(candidato.distanciaKm * 1000 / 50) * 50)} m de tu destino`
      : `a ${candidato.distanciaKm.toFixed(1)} km de tu destino`);
  }
  if (!candidato.item._esLugar && candidato.item.start_date) partes.push('es en tus fechas');
  else if (candidato.item._esLugar) partes.push('puedes ir cualquier día');
  if (precioPublicadoItem(candidato.item) === 0) partes.push('gratis');
  return partes.slice(0, 3).join(' · ');
}
/* Fin de motivoItinerario */

/* Inicio de resumenGastosItinerario */
/* Gastos solo con precios publicados. Sin publicar se cuenta aparte
   y se dice; jamás se rellena con un estimado inventado. */
export function resumenGastosItinerario(itinerario) {
  const porDia = (itinerario?.dias || []).map((dia) => {
    let totalPublicado = 0, conPrecio = 0, sinPublicar = 0;
    for (const actividad of dia.actividades || []) {
      const precio = actividad.precio ?? precioPublicadoItem(actividad.item);
      if (precio === null || precio === undefined) sinPublicar += 1;
      else { totalPublicado += precio; conPrecio += 1; }
    }
    return { fecha: dia.fecha, totalPublicado, conPrecio, sinPublicar, actividades: (dia.actividades || []).length };
  });
  const totalPublicado = porDia.reduce((s, d) => s + d.totalPublicado, 0);
  const conPrecio = porDia.reduce((s, d) => s + d.conPrecio, 0);
  const sinPublicar = porDia.reduce((s, d) => s + d.sinPublicar, 0);
  const presupuestoNumero = { gratis: 0, 300: 300, 700: 700, 1500: 1500 }[itinerario?.presupuesto];
  return {
    porDia,
    totalPublicado,
    conPrecio,
    sinPublicar,
    actividades: conPrecio + sinPublicar,
    presupuestoPorPersona: presupuestoNumero === undefined ? null : presupuestoNumero,
    nota: sinPublicar
      ? `${sinPublicar} actividad(es) sin precio publicado: no se suman al total.`
      : 'Todas las actividades traen precio publicado.',
  };
}
/* Fin de resumenGastosItinerario */

/* Inicio de reemplazarActividadItinerario */
/* Regenera UNA actividad del día sin tocar las demás. */
export function reemplazarActividadItinerario(datos, itinerario, indiceDia, indiceActividad, opciones = {}) {
  const usados = [];
  (itinerario?.dias || []).forEach((dia) => (dia.actividades || []).forEach((a) =>
    usados.push(String(a.item?.id ?? a.item?.name))));
  const dia = itinerario?.dias?.[indiceDia];
  if (!dia) return itinerario;
  const nuevo = generarItinerario(datos, {
    destino: itinerario.destino,
    inicio: dia.fecha,
    dias: 1,
    preferencias: opciones.preferencias || itinerario.preferencias,
    con: opciones.con || itinerario.con,
    presupuesto: opciones.presupuesto || itinerario.presupuesto,
    actividadesPorDia: 6,
    hoy: opciones.hoy,
    excluirIds: [...usados, ...(opciones.excluirIds || [])],
  });
  const reemplazo = nuevo.dias[0]?.actividades?.[0];
  if (!reemplazo) return itinerario;
  const anterior = dia.actividades[indiceActividad];
  reemplazo.franja = anterior?.franja || reemplazo.franja;
  reemplazo.horaSugerida = anterior?.horaPublicada ? '' : (anterior?.horaSugerida || reemplazo.horaSugerida);
  dia.actividades[indiceActividad] = reemplazo;
  itinerario.gastos = resumenGastosItinerario(itinerario);
  return itinerario;
}
/* Fin de reemplazarActividadItinerario */

/* Inicio de moverActividadItinerario */
export function moverActividadItinerario(itinerario, indiceDia, desde, hasta) {
  const actividades = itinerario?.dias?.[indiceDia]?.actividades;
  if (!actividades || desde < 0 || hasta < 0 || desde >= actividades.length || hasta >= actividades.length) return itinerario;
  const [actividad] = actividades.splice(desde, 1);
  actividades.splice(hasta, 0, actividad);
  return itinerario;
}
/* Fin de moverActividadItinerario */

/* Inicio de quitarActividadItinerario */
export function quitarActividadItinerario(itinerario, indiceDia, indiceActividad) {
  const actividades = itinerario?.dias?.[indiceDia]?.actividades;
  if (actividades) actividades.splice(indiceActividad, 1);
  if (itinerario) itinerario.gastos = resumenGastosItinerario(itinerario);
  return itinerario;
}
/* Fin de quitarActividadItinerario */
