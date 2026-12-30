/* asistente.js — 2DTODAY v29 (GoyGo conversacional)
   GoyGo SIN IA externa: motor conversacional por reglas sobre los
   datos YA cargados por la app (eventos, lugares, bazares, carreras,
   Gastronomía, escapadas, tours y publicidad). Entiende frases
   completas en español coloquial, recuerda fecha/zona/compañía/
   presupuesto/interés entre mensajes y responde como persona:
   reconoce lo que pediste, recomienda 3-5 opciones reales cercanas
   a tu zona y fecha, explica en una línea por qué cada una y deja
   chips de seguimiento contextuales (nunca un muro genérico).
   No inventa eventos, horas ni precios: si no hay exacto, ofrece lo
   más cercano en fecha/zona y lo dice natural. La lógica pura
   (interpretarConsulta / responderGoyGo) no toca el DOM: se prueba
   con node en scripts/probar-goygo.mjs. */
import { detectarAmenidadesTexto, tieneAmenidad, textoAmenidades, amenidadesVerificadas } from "./amenidades.js";
import { catOf, iconoPinCategoriaHTML } from "./categorias.js";
import { esTourActivo, esTourGratis, etiquetaPrecioTour, tourCaeEnFechas } from "./tours.js";

/* Inicio de normalizarTextoAsistente */
export function normalizarTextoAsistente(valor) {
  return String(valor ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:()"']/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
/* Fin de normalizarTextoAsistente */

/* Inicio de escaparHtmlAsistente */
function escaparHtmlAsistente(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* Fin de escaparHtmlAsistente */

/* Inicio de distanciaEdicionGoyGo */
/* Levenshtein corto para tolerar errores leves: "zapopna",
   "recomiednas", "conciretos". Solo palabras de 5+ letras y
   distancia 1 (2 si la palabra es larga). */
function distanciaEdicionGoyGo(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      // Transposición de letras vecinas ("zapopna") cuenta como 1 error.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}
/* Fin de distanciaEdicionGoyGo */

/* Inicio de contieneGoyGo */
/* ¿La frase normalizada contiene alguna de las frases? Además de la
   coincidencia exacta, una palabra suelta larga casa con error leve. */
function contieneGoyGo(q, frases) {
  const texto = ` ${q} `;
  return frases.some((frase) => {
    const f = normalizarTextoAsistente(frase);
    if (texto.includes(` ${f} `) || texto.includes(f)) return true;
    if (!f.includes(' ') && f.length >= 5) {
      return q.split(' ').some((palabra) =>
        palabra.length >= 5 && distanciaEdicionGoyGo(palabra, f) <= (f.length >= 8 ? 2 : 1));
    }
    return false;
  });
}
/* Fin de contieneGoyGo */

/* Inicio de zonas conocidas de GoyGo (v29) */
/* Puntos de referencia para ordenar por cercanía cuando la persona
   dice dónde se queda o dónde va a estar. No son eventos ni lugares
   inventados: solo el centro de cada zona. */
export const ZONAS_GOYGO = [
  { clave: 'zapopan-centro', etiqueta: 'el centro de Zapopan', ciudad: 'Guadalajara', lat: 20.7217, lng: -103.3918,
    alias: ['centro de zapopan', 'zapopan centro', 'centro historico de zapopan', 'zapopan'] },
  { clave: 'guadalajara-centro', etiqueta: 'el centro de Guadalajara', ciudad: 'Guadalajara', lat: 20.6767, lng: -103.3475,
    alias: ['centro de guadalajara', 'centro historico', 'centro de gdl', 'centro'] },
  { clave: 'tlaquepaque-centro', etiqueta: 'el centro de Tlaquepaque', ciudad: 'Guadalajara', lat: 20.6400, lng: -103.3110,
    alias: ['centro de tlaquepaque', 'tlaquepaque centro', 'san pedro tlaquepaque', 'tlaquepaque'] },
  { clave: 'chapultepec', etiqueta: 'Chapultepec', ciudad: 'Guadalajara', lat: 20.6740, lng: -103.3690,
    alias: ['chapultepec', 'av chapultepec', 'avenida chapultepec', 'la americana', 'colonia americana'] },
  { clave: 'tlajomulco-centro', etiqueta: 'Tlajomulco', ciudad: 'Guadalajara', lat: 20.4740, lng: -103.4470,
    alias: ['tlajomulco', 'real del valle', 'santa anita'] },
  { clave: 'tonala-centro', etiqueta: 'el centro de Tonalá', ciudad: 'Guadalajara', lat: 20.6240, lng: -103.2340,
    alias: ['centro de tonala', 'tonala'] },
  { clave: 'andares', etiqueta: 'Andares / Puerta de Hierro', ciudad: 'Guadalajara', lat: 20.7100, lng: -103.4120,
    alias: ['andares', 'puerta de hierro'] },
  { clave: 'providencia', etiqueta: 'Providencia', ciudad: 'Guadalajara', lat: 20.6900, lng: -103.3800,
    alias: ['providencia'] },
  { clave: 'plaza-del-sol', etiqueta: 'Plaza del Sol', ciudad: 'Guadalajara', lat: 20.6500, lng: -103.3970,
    alias: ['plaza del sol', 'ciudad del sol'] },
  { clave: 'iteso', etiqueta: 'el sur, por el ITESO', ciudad: 'Guadalajara', lat: 20.6070, lng: -103.4170,
    alias: ['iteso', 'periferico sur'] },
];
/* Fin de zonas conocidas de GoyGo (v29) */

/* Inicio de detectarZonaGoyGo */
function detectarZonaGoyGo(q) {
  // Primero alias largos (centro de zapopan) antes que cortos (centro).
  const candidatas = [];
  for (const zona of ZONAS_GOYGO) {
    for (const alias of zona.alias) {
      if (contieneGoyGo(q, [alias])) candidatas.push({ zona, largo: alias.length });
    }
  }
  candidatas.sort((a, b) => b.largo - a.largo);
  return candidatas[0]?.zona || null;
}
/* Fin de detectarZonaGoyGo */

/* Inicio de claveFechaAsistente */
function claveFechaAsistente(fecha) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/* Fin de claveFechaAsistente */

/* Inicio de fechaDesdeClaveGoyGo */
function fechaDesdeClaveGoyGo(clave) {
  return new Date(`${clave}T12:00:00`);
}
/* Fin de fechaDesdeClaveGoyGo */

/* Inicio de sumarDiasGoyGo */
function sumarDiasGoyGo(fecha, dias) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  d.setDate(d.getDate() + dias);
  return d;
}
/* Fin de sumarDiasGoyGo */

const DIAS_SEMANA_GOYGO = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES_GOYGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NUMEROS_GOYGO = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30 };

/* Inicio de etiquetaDiaGoyGo */
/* "sábado 2 de enero" para hablar como persona, no en ISO. */
export function etiquetaDiaGoyGo(clave) {
  const d = fechaDesdeClaveGoyGo(clave);
  const nombres = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  return `${nombres[d.getDay()]} ${d.getDate()} de ${MESES_GOYGO[d.getMonth()]}`;
}
/* Fin de etiquetaDiaGoyGo */

/* Inicio de rangoFechaAsistente */
/* Compatibilidad v24-v28: rango [desde, hasta] según código de fecha.
   'finde' = sábado y domingo que vienen (si hoy es fin, este fin). */
export function rangoFechaAsistente(fecha, hoy = new Date()) {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (fecha === 'hoy') return [claveFechaAsistente(base), claveFechaAsistente(base)];
  if (fecha === 'manana') return [claveFechaAsistente(sumarDiasGoyGo(base, 1)), claveFechaAsistente(sumarDiasGoyGo(base, 1))];
  if (fecha === 'finde') {
    const sab = sumarDiasGoyGo(base, (6 - base.getDay() + 7) % 7 === 0 && base.getDay() === 0 ? -1 : (6 - base.getDay() + 7) % 7);
    return [claveFechaAsistente(sab), claveFechaAsistente(sumarDiasGoyGo(sab, 1))];
  }
  if (fecha === '7dias') return [claveFechaAsistente(base), claveFechaAsistente(sumarDiasGoyGo(base, 7))];
  if (fecha === 'mes') {
    const fin = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return [claveFechaAsistente(base), claveFechaAsistente(fin)];
  }
  return [claveFechaAsistente(base), '9999-12-31'];
}
/* Fin de rangoFechaAsistente */

/* Inicio de detectarFechaGoyGo */
/* Fechas relativas coloquiales -> { codigo, rango, etiqueta }.
   "próximo fin" entre semana = el fin que viene; si hoy ya es fin,
   el siguiente. "este fin" = el fin en curso o el que viene. */
function detectarFechaGoyGo(q, hoy) {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const rango = (desde, hasta, codigo, etiqueta) => ({
    codigo, rango: [claveFechaAsistente(desde), claveFechaAsistente(hasta)], etiqueta,
  });
  const finDeSemana = (desplazarSemanas, etiqueta) => {
    let sab = sumarDiasGoyGo(base, (6 - base.getDay() + 7) % 7);
    if (base.getDay() === 0) sab = sumarDiasGoyGo(base, -1); // hoy domingo: este fin empezó ayer
    sab = sumarDiasGoyGo(sab, desplazarSemanas * 7);
    return rango(sab, sumarDiasGoyGo(sab, 1), 'finde', etiqueta);
  };
  // Fecha explícita: "2 de enero", "15 de febrero"
  const explicita = q.match(/\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/);
  if (explicita) {
    let fecha = new Date(base.getFullYear(), MESES_GOYGO.indexOf(explicita[2]), Number(explicita[1]));
    if (fecha < base) fecha = new Date(base.getFullYear() + 1, fecha.getMonth(), fecha.getDate());
    return rango(fecha, fecha, 'rango', `el ${etiquetaDiaGoyGo(claveFechaAsistente(fecha))}`);
  }
  // "en 15 días", "dentro de dos semanas", "en una semana"
  const enDias = q.match(/\b(?:en|dentro de) (\d{1,3}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta) (dias|dia|semanas|semana)\b/);
  if (enDias) {
    const n = /^\d+$/.test(enDias[1]) ? Number(enDias[1]) : NUMEROS_GOYGO[enDias[1]];
    const dias = enDias[2].startsWith('semana') ? n * 7 : n;
    const fecha = sumarDiasGoyGo(base, dias);
    return rango(fecha, sumarDiasGoyGo(fecha, 2), 'rango',
      `alrededor del ${etiquetaDiaGoyGo(claveFechaAsistente(fecha))}`);
  }
  if (contieneGoyGo(q, ['pasado manana'])) {
    const fecha = sumarDiasGoyGo(base, 2);
    return rango(fecha, fecha, 'rango', `pasado mañana (${etiquetaDiaGoyGo(claveFechaAsistente(fecha))})`);
  }
  if (contieneGoyGo(q, ['proximo fin', 'fin que viene', 'fin de semana que viene', 'siguiente fin', 'otro fin'])) {
    return finDeSemana(base.getDay() === 0 || base.getDay() === 6 ? 1 : 0, 'el próximo fin de semana');
  }
  if (contieneGoyGo(q, ['este fin', 'fin de semana', 'finde', 'el fin'])) {
    return finDeSemana(0, 'este fin de semana');
  }
  if (contieneGoyGo(q, ['puente'])) {
    // Puente: del viernes que viene al lunes siguiente.
    const vie = sumarDiasGoyGo(base, (5 - base.getDay() + 7) % 7);
    return rango(vie, sumarDiasGoyGo(vie, 3), 'rango', 'el puente');
  }
  if (contieneGoyGo(q, ['vacaciones'])) {
    return rango(base, sumarDiasGoyGo(base, 14), 'rango', 'tus vacaciones');
  }
  if (contieneGoyGo(q, ['proxima semana', 'semana que viene', 'siguiente semana'])) {
    const lunes = sumarDiasGoyGo(base, ((8 - base.getDay()) % 7) || 7);
    return rango(lunes, sumarDiasGoyGo(lunes, 6), 'rango', 'la próxima semana');
  }
  if (contieneGoyGo(q, ['esta semana'])) {
    const domingo = sumarDiasGoyGo(base, (7 - base.getDay()) % 7);
    return rango(base, domingo, '7dias', 'esta semana');
  }
  if (contieneGoyGo(q, ['mes que viene', 'proximo mes'])) {
    const desde = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    const hasta = new Date(base.getFullYear(), base.getMonth() + 2, 0);
    return rango(desde, hasta, 'rango', 'el próximo mes');
  }
  if (contieneGoyGo(q, ['este mes'])) {
    return rango(base, new Date(base.getFullYear(), base.getMonth() + 1, 0), 'mes', 'este mes');
  }
  // Día de la semana suelto: "el sábado", "y el domingo", "el viernes"
  for (let i = 0; i < 7; i++) {
    if (contieneGoyGo(q, [DIAS_SEMANA_GOYGO[i]])) {
      let delta = (i - base.getDay() + 7) % 7;
      if (delta === 0 && contieneGoyGo(q, ['proximo', 'siguiente'])) delta = 7;
      const fecha = sumarDiasGoyGo(base, delta);
      return rango(fecha, fecha, 'rango', `el ${etiquetaDiaGoyGo(claveFechaAsistente(fecha))}`);
    }
  }
  if (contieneGoyGo(q, ['manana'])) {
    const fecha = sumarDiasGoyGo(base, 1);
    return rango(fecha, fecha, 'manana', 'mañana');
  }
  if (contieneGoyGo(q, ['hoy', 'esta noche', 'ahorita', 'al rato', 'esta tarde'])) {
    return rango(base, base, 'hoy', contieneGoyGo(q, ['esta noche']) ? 'esta noche' : 'hoy');
  }
  if (contieneGoyGo(q, ['proximos dias', '7 dias'])) {
    return rango(base, sumarDiasGoyGo(base, 7), '7dias', 'los próximos días');
  }
  return null;
}
/* Fin de detectarFechaGoyGo */

/* Inicio de interpretarConsulta (v29) */
/* Frase completa -> consulta estructurada. Ej.: "Voy a estar el
   próximo fin y me voy a quedar en el centro de Zapopan, ¿qué me
   recomiendas?" -> fecha finde con rango real + zona Zapopan centro
   + intención recomendar. Sin acentos y con errores leves también. */
export function interpretarConsulta(texto, hoy = new Date()) {
  const q = normalizarTextoAsistente(texto);
  const tiene = (...frases) => contieneGoyGo(q, frases);
  const consulta = {
    textoOriginal: String(texto ?? '').trim(),
    intencion: null,        // 'explorar'|'planear'|'recomendar'|null
    social: null,           // 'saludo'|'gracias'|'adios'|'ayuda'|'quien'
    seguimiento: null,      // 'otros'|'ese-no'|'mas-barato'|'mas-cerca'|'perfectday'
    fecha: null,            // código compat: hoy|manana|finde|7dias|mes|rango
    rango: null,            // [desde, hasta] YYYY-MM-DD
    etiquetaFecha: null,    // "el próximo fin de semana"
    categoria: null,
    familia: false,
    gratis: false,
    cerca: false,
    radioKm: null,
    zona: null,             // { clave, etiqueta, ciudad, lat, lng }
    con: null,              // 'solo'|'pareja'|'familia'
    presupuesto: null,      // 'gratis'|'300'|'700'|'1500'|'sin-limite'
    ciudad: null,
    amenidades: [],
    noche: false,
    lluvia: false,
    aireLibre: false,
    caminar: null,          // 'poco'|'mucho'
    termino: '',
  };
  // Social primero: saludos y cierres no buscan eventos.
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que onda|que tal)\b/.test(q) && q.split(' ').length <= 5) consulta.social = 'saludo';
  else if (tiene('gracias', 'muchas gracias', 'te agradezco')) consulta.social = 'gracias';
  else if (tiene('adios', 'hasta luego', 'nos vemos', 'bye')) consulta.social = 'adios';
  else if (tiene('quien eres', 'como te llamas', 'tu nombre')) consulta.social = 'quien';
  else if (tiene('ayuda', 'que puedes hacer', 'para que sirves', 'como funcionas')) consulta.social = 'ayuda';

  // Seguimiento conversacional.
  if (tiene('armame el plan', 'hazme el plan', 'arma mi plan', 'perfect day', 'armame mi dia', 'quiero ese plan')) consulta.seguimiento = 'perfectday';
  else if (tiene('ese no', 'esa no', 'no me gusta', 'no me late', 'mejor otro', 'otra cosa')) consulta.seguimiento = 'ese-no';
  else if (tiene('algo mas barato', 'mas barato', 'mas economico', 'algo barato')) consulta.seguimiento = 'mas-barato';
  else if (tiene('mas cerca', 'algo mas cerca', 'que quede cerca', 'mas cerquita')) consulta.seguimiento = 'mas-cerca';
  else if (/^(otros|otras|mas|dame mas|otras opciones|otros planes|que mas|y que mas)\b/.test(q)) consulta.seguimiento = 'otros';

  if (tiene('planear', 'planifica', 'itinerario', 'armar mi dia', 'plan de viaje', 'organizar mi dia')) consulta.intencion = 'planear';
  else if (tiene('recomiendas', 'recomienda', 'recomendacion', 'que puedo hacer', 'que hacer', 'que hay', 'planes', 'aburrido', 'aburrida', 'a donde voy', 'donde ir', 'que me sugieres', 'sugerencias', 'voy a estar', 'me voy a quedar', 'me quedo', 'estare en', 'visitar')) consulta.intencion = 'recomendar';
  else if (tiene('explorar', 'ver opciones')) consulta.intencion = 'explorar';

  const fecha = detectarFechaGoyGo(q, hoy);
  if (fecha) {
    consulta.fecha = fecha.codigo;
    consulta.rango = fecha.rango;
    consulta.etiquetaFecha = fecha.etiqueta;
  }
  consulta.zona = detectarZonaGoyGo(q);
  consulta.amenidades = detectarAmenidadesTexto(` ${q} `);

  if (tiene('concierto', 'musica en vivo', 'tocada', 'banda en vivo', 'musica')) consulta.categoria = 'conciertos';
  else if (tiene('museo', 'exposicion')) consulta.categoria = 'museum';
  else if (tiene('bazar', 'tianguis', 'mercadito')) consulta.categoria = 'bazar';
  else if (tiene('unidad deportiva', 'unidades deportivas', 'polideportivo')) consulta.categoria = 'unidad_deportiva';
  else if (tiene('carrera', 'maraton') || (tiene('correr') && !consulta.amenidades.includes('pista_correr'))) consulta.categoria = 'carreras';
  else if (tiene('comer', 'comida', 'gastronomia', 'restaurante', 'antojo', 'cenar', 'desayunar', 'tacos', 'birria', 'tortas ahogadas')) consulta.categoria = 'comer';
  else if (tiene('escapada', 'escapadita', 'tour', 'paseo fuera', 'salir de la ciudad', 'pueblo magico')) consulta.categoria = 'escapadas';
  else if (tiene('teatro', 'obra de teatro', 'obra')) consulta.categoria = 'theatre';
  else if (tiene('parque', 'bosque')) consulta.categoria = 'park';
  else if (tiene('galeria', 'arte', 'pintura')) consulta.categoria = 'art_gallery';
  else if (tiene('monumento', 'historia', 'historico')) consulta.categoria = 'monument';
  else if (tiene('cine', 'pelicula')) consulta.categoria = 'movie_theater';
  else if (tiene('boliche', 'bolos')) consulta.categoria = 'bowling_alley';
  else if (tiene('biblioteca', 'libros', 'leer')) consulta.categoria = 'library';
  else if (tiene('acuario')) consulta.categoria = 'aquarium';
  else if (tiene('zoologico')) consulta.categoria = 'zoo';
  else if (tiene('diversiones', 'juegos mecanicos', 'feria')) consulta.categoria = 'amusement_park';
  else if (tiene('festival')) consulta.categoria = 'festival';
  else if (tiene('deporte', 'futbol', 'estadio')) consulta.categoria = 'unidad_deportiva';

  consulta.familia = tiene('nino', 'nina', 'ninos', 'familia', 'familiar', 'infantil', 'bebe', 'hijos', 'hijo', 'hija');
  consulta.gratis = tiene('gratis', 'gratuito', 'gratuita', 'entrada libre', 'sin costo', 'sin pagar', 'no gastar');
  consulta.noche = tiene('noche', 'nocturno', 'vida nocturna', 'antro', 'bar', 'de noche');
  consulta.lluvia = tiene('lluvia', 'lloviendo', 'llueve', 'bajo techo', 'interior', 'techado');
  consulta.aireLibre = tiene('aire libre', 'al aire libre', 'exterior', 'naturaleza', 'caminar en un parque');
  if (tiene('caminar poco', 'poco caminar', 'sin caminar mucho', 'no caminar', 'en carro', 'con carro')) consulta.caminar = 'poco';
  else if (tiene('caminar mucho', 'a pie', 'caminando', 'me gusta caminar')) consulta.caminar = 'mucho';

  if (tiene('solo yo', 'voy solo', 'voy sola', 'para mi solo', 'para mi sola', 'yo solo', 'yo sola')) consulta.con = 'solo';
  else if (tiene('en pareja', 'con mi pareja', 'mi novia', 'mi novio', 'mi esposa', 'mi esposo', 'romantico', 'cita')) consulta.con = 'pareja';
  else if (consulta.familia) consulta.con = 'familia';
  if (consulta.gratis) consulta.presupuesto = 'gratis';
  else if (tiene('barato', 'economico', 'poco presupuesto', 'hasta 300', '300 pesos')) consulta.presupuesto = '300';
  else if (tiene('moderado', 'hasta 700', '700 pesos')) consulta.presupuesto = '700';
  else if (tiene('premium', 'hasta 1500', 'hasta 1 500', '1500 pesos')) consulta.presupuesto = '1500';
  else if (tiene('sin limite', 'sin tope', 'lo que cueste', 'no importa el precio')) consulta.presupuesto = 'sin-limite';

  if (consulta.zona) consulta.ciudad = consulta.zona.ciudad;
  else if (tiene('guadalajara', 'jalisco', 'gdl')) consulta.ciudad = 'Guadalajara';
  else if (tiene('ciudad de mexico', 'cdmx')) consulta.ciudad = 'Ciudad de México';
  else if (tiene('monterrey')) consulta.ciudad = 'Monterrey';
  else if (tiene('medellin')) consulta.ciudad = 'Medellín';
  consulta.cerca = tiene('cerca de mi', 'cerca de aqui', 'a mi alrededor', 'alrededor de mi', 'cerca de donde estoy');
  if (consulta.cerca) consulta.radioKm = 5;

  const reconocida = !!(consulta.intencion || consulta.social || consulta.seguimiento ||
    consulta.fecha || consulta.categoria || consulta.zona || consulta.familia ||
    consulta.gratis || consulta.cerca || consulta.amenidades.length || consulta.con ||
    consulta.presupuesto || consulta.ciudad || consulta.noche || consulta.lluvia || consulta.aireLibre);
  if (!reconocida && q) consulta.termino = q;
  return consulta;
}
/* Fin de interpretarConsulta (v29) */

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
/* Gratis SOLO si la fuente lo dice en los datos (precio 0 / "gratis" /
   "entrada libre"). Sin dato de precio no se afirma que sea gratis. */
function esGratisAsistente(item) {
  if (item._esTour || item.category === 'tour') return esTourGratis(item);
  const precio = item.price ?? item.precio ?? item.costo;
  if (precio === 0 || precio === '0') return true;
  const texto = normalizarTextoAsistente(`${precio ?? ''} ${item.summary ?? ''} ${item.description ?? ''}`);
  return /(^|\s)(gratis|gratuito|gratuita|entrada libre|sin costo)(\s|$)/.test(texto);
}
/* Fin de esGratisAsistente */

/* Inicio de esFamiliarAsistente */
function esFamiliarAsistente(item) {
  const audiencia = item.audience || item.audiencia || {};
  if (audiencia.kids || audiencia.bebes) return true;
  const texto = textoBuscableAsistente(item);
  return /familiar|infantil|para ninos|ninos/.test(texto) ||
    ['amusement_park', 'zoo', 'aquarium', 'park'].includes(item.category);
}
/* Fin de esFamiliarAsistente */

/* Inicio de coincideCategoriaAsistente */
function coincideCategoriaAsistente(item, categoria) {
  if (!categoria) return true;
  const texto = textoBuscableAsistente(item);
  if (categoria === 'conciertos') {
    return /concierto|musica/.test(normalizarTextoAsistente(item.categoryLabel || '')) || /concierto/.test(texto);
  }
  if (categoria === 'bazar') return !!item._esBazar;
  if (categoria === 'carreras') return !!item._esCarrera;
  if (categoria === 'comer') {
    return !!item._esRutaComida ||
      (!!item._esPublicidad && /comida|restaurante|gastronomia|antojo|cocina/.test(texto));
  }
  if (categoria === 'escapadas') return !!item._esEscapada || !!item._esTour;
  return item.category === categoria;
}
/* Fin de coincideCategoriaAsistente */

/* Inicio de esDemoAsistente */
export function esDemoAsistente(item) {
  if (item?.demo === true) return true;
  const texto = `${item?.route_status || ''} ${item?.id || ''} ${item?.name || ''}`.toLowerCase();
  return /ejemplo|demo/.test(texto);
}
/* Fin de esDemoAsistente */

/* Inicio de poolAsistente */
/* Todas las colecciones cargadas, marcadas por tipo. */
function poolAsistente(datos) {
  return [
    ...(datos.eventos || []),
    ...(datos.lugares || []).map((l) => ({ ...l, _esLugar: true })),
    ...(datos.bazares || []).map((b) => ({ ...b, _esBazar: true, category: 'bazar' })),
    ...(datos.carreras || []).map((c) => ({ ...c, _esCarrera: true })),
    ...(datos.rutasComida || []).filter((r) => r.active !== false)
      .map((r) => ({ ...r, _esRutaComida: true, category: 'rutas_comida' })),
    ...(datos.escapadas || []).filter((t) => t.active !== false && t.is_sponsored === true && t.is_template !== true)
      .map((t) => ({ ...t, _esEscapada: true })),
    ...(datos.tours || datos.tour || []).filter(esTourActivo)
      .map((t) => ({ ...t, _esTour: true, category: 'tour' })),
    ...(datos.publicidad || []).filter((a) => a && a.active !== false)
      .map((a) => ({ ...a, _esPublicidad: true, is_sponsored: true })),
  ];
}
/* Fin de poolAsistente */

const CATEGORIAS_LUGAR_GOYGO = ['museum', 'park', 'art_gallery', 'monument', 'library',
  'bowling_alley', 'unidad_deportiva', 'aquarium', 'zoo', 'amusement_park', 'theatre'];
const CATEGORIAS_INTERIOR_GOYGO = ['museum', 'theatre', 'library', 'movie_theater',
  'art_gallery', 'aquarium', 'amusement_park', 'bowling_alley'];
const CATEGORIAS_AIRE_GOYGO = ['park', 'unidad_deportiva', 'monument', 'stadium', 'zoo'];

/* Inicio de caeEnRangoGoyGo */
/* ¿El registro fechado cae en el rango? Lugares permanentes: siempre.
   Tours/bazares recurrentes: por sus días. Demo: siempre (marcado). */
function caeEnRangoGoyGo(item, rango, hoy) {
  if (item._esLugar || esDemoAsistente(item)) return true;
  const [desde, hasta] = rango;
  const finReal = hasta === '9999-12-31' ? claveFechaAsistente(sumarDiasGoyGo(hoy, 30)) : hasta;
  if (item._esTour) {
    const fechas = [];
    let cursor = fechaDesdeClaveGoyGo(desde);
    while (claveFechaAsistente(cursor) <= finReal && fechas.length < 62) {
      fechas.push(new Date(cursor)); cursor = sumarDiasGoyGo(cursor, 1);
    }
    return tourCaeEnFechas(item, fechas);
  }
  if (item._esBazar && Array.isArray(item.dias) && item.dias.length && !item.start_date) {
    const dias = item.dias.map(normalizarTextoAsistente);
    let cursor = fechaDesdeClaveGoyGo(desde);
    while (claveFechaAsistente(cursor) <= finReal) {
      if (dias.includes(DIAS_SEMANA_GOYGO[cursor.getDay()])) return true;
      cursor = sumarDiasGoyGo(cursor, 1);
    }
    return false;
  }
  if (item.start_date) return item.start_date >= desde && item.start_date <= hasta;
  return false;
}
/* Fin de caeEnRangoGoyGo */

/* Inicio de motivoGoyGo */
/* Una línea de por qué se recomienda, solo con datos reales. */
function motivoGoyGo(item, consulta, distanciaKm) {
  const partes = [];
  if (Number.isFinite(distanciaKm)) {
    const dist = distanciaKm < 1 ? `${Math.max(50, Math.round(distanciaKm * 1000 / 50) * 50)} m` : `${distanciaKm.toFixed(1)} km`;
    partes.push(consulta.zona ? `a ${dist} ${consulta.zona.etiqueta.startsWith('el ') ? 'del' + consulta.zona.etiqueta.slice(2) : 'de ' + consulta.zona.etiqueta}` : `a ${dist} de ti`);
  }
  if (!item._esLugar && item.start_date) partes.push(`es el ${etiquetaDiaGoyGo(item.start_date)}${item.start_time && item.start_time !== '00:00' ? ` a las ${item.start_time}` : ''}`);
  else if (item._esLugar) partes.push('puedes ir cualquier día');
  if (esGratisAsistente(item)) partes.push('gratis');
  if (consulta.familia && esFamiliarAsistente(item)) partes.push('bueno con niños');
  const amenidades = (consulta.amenidades || []).filter((c) => tieneAmenidad(item, c));
  if (amenidades.length) partes.push(`tiene ${amenidadesVerificadas(item).filter((a) => amenidades.includes(a.clave)).map((a) => a.etiqueta.toLowerCase()).join(' y ')}`);
  if (consulta.lluvia && CATEGORIAS_INTERIOR_GOYGO.includes(item.category)) partes.push('bajo techo, ideal con lluvia');
  if (consulta.aireLibre && CATEGORIAS_AIRE_GOYGO.includes(item.category)) partes.push('al aire libre');
  return partes.slice(0, 3).join(' · ');
}
/* Fin de motivoGoyGo */

/* Inicio de recomendarGoyGo (v29) */
/* Recomendaciones reales ordenadas por cercanía a la zona + fecha +
   interés, con diversidad (no 5 museos seguidos ni el mismo evento
   duplicado). Escalera de relajación: exacto -> sin categoría ->
   gratis relajado -> fecha ampliada. Nunca devuelve vacío si hay
   datos; marca `relajado` para decirlo natural en el mensaje. */
export function recomendarGoyGo(datos, consulta, opciones = {}) {
  const limite = opciones.limite || 5;
  const hoy = opciones.hoy || new Date();
  const hoyClave = claveFechaAsistente(hoy);
  const punto = consulta.zona
    ? { lat: consulta.zona.lat, lng: consulta.zona.lng }
    : (opciones.ubicacion || null);
  const rango = consulta.rango || rangoFechaAsistente(consulta.fecha, hoy);
  const excluidos = new Set(opciones.excluirIds || []);
  const pool = poolAsistente(datos);

  const evaluar = (relajar) => {
    const candidatos = [];
    const vistos = new Set();
    for (const item of pool) {
      if (!item || !(item.name || item.title)) continue;
      const id = String(item.id ?? item.name);
      if (excluidos.has(id)) continue;
      const claveNombre = `${normalizarTextoAsistente(item.name || item.title)}|${item._esLugar ? 'lugar' : item.start_date || ''}`;
      if (vistos.has(claveNombre)) continue;
      const esDemo = esDemoAsistente(item);
      // Pasados fuera (salvo demo marcado).
      if (!item._esLugar && !esDemo && item.start_date && item.start_date < hoyClave) continue;
      const enRango = caeEnRangoGoyGo(item, rango, hoy);
      if (!enRango && relajar < 3) continue;
      if (!enRango && item.start_date && item.start_date > claveFechaAsistente(sumarDiasGoyGo(fechaDesdeClaveGoyGo(rango[1] === '9999-12-31' ? hoyClave : rango[1]), 14))) continue;
      // Con fecha pedida, lugares permanentes entran si hay zona, si se
      // pidió categoría de lugar o recomendación general: mezclan con
      // los eventos de ese día (lo que faltaba en el ejemplo de Alan).
      if (item._esLugar && consulta.fecha && !consulta.zona &&
          !CATEGORIAS_LUGAR_GOYGO.includes(consulta.categoria) &&
          !(consulta.amenidades || []).length && consulta.intencion !== 'recomendar') continue;
      const coincideCat = coincideCategoriaAsistente(item, consulta.categoria);
      if (consulta.categoria && !coincideCat && relajar < 1) continue;
      if ((consulta.amenidades || []).some((c) => !tieneAmenidad(item, c))) continue;
      if (consulta.gratis && !esGratisAsistente(item) && relajar < 2) continue;
      if (consulta.termino) {
        const texto = textoBuscableAsistente(item);
        const palabras = consulta.termino.split(' ').filter((p) => p.length > 2);
        if (palabras.length && !palabras.every((p) => texto.includes(p)) && relajar < 1) continue;
      }
      const coords = coordsAsistente(item);
      const distanciaKm = punto && coords ? distanciaKmAsistente(punto, coords) : null;
      if (consulta.radioKm && distanciaKm !== null && distanciaKm > consulta.radioKm && relajar < 3) continue;
      if (consulta.cerca && !punto) continue;

      let puntos = 0;
      if (!item._esLugar && enRango && consulta.fecha) puntos += 55;
      else if (!item._esLugar && item.start_date) {
        const dias = Math.max(0, (fechaDesdeClaveGoyGo(item.start_date) - hoy) / 86400000);
        puntos += Math.max(0, 30 - dias * 2);
      }
      if (item._esLugar) puntos += consulta.zona ? 30 : 18;
      if (coincideCat && consulta.categoria) puntos += 40;
      if (Number.isFinite(distanciaKm)) {
        const peso = consulta.caminar === 'poco' ? 14 : 9;
        puntos += Math.max(0, 60 - distanciaKm * peso);
      }
      if (consulta.familia) puntos += esFamiliarAsistente(item) ? 30 : -25;
      if (consulta.con === 'pareja' && ['art_gallery', 'museum', 'theatre', 'park', 'movie_theater'].includes(item.category)) puntos += 15;
      if (consulta.gratis || consulta.presupuesto === 'gratis') puntos += esGratisAsistente(item) ? 35 : -10;
      else if (consulta.presupuesto === '300') puntos += esGratisAsistente(item) ? 20 : 0;
      if (consulta.noche) {
        const hora = Number(String(item.start_time || '').slice(0, 2));
        if (Number.isFinite(hora) && hora >= 17) puntos += 30;
        else if (['theatre', 'movie_theater', 'bowling_alley'].includes(item.category)) puntos += 12;
        else puntos -= 12;
      }
      if (consulta.lluvia) puntos += CATEGORIAS_INTERIOR_GOYGO.includes(item.category) ? 35 : -20;
      if (consulta.aireLibre) puntos += CATEGORIAS_AIRE_GOYGO.includes(item.category) ? 35 : -10;
      puntos += (consulta.amenidades || []).filter((c) => tieneAmenidad(item, c)).length * 25;
      puntos += Math.min(10, amenidadesVerificadas(item).length * 2);
      if (item.is_sponsored) puntos += 6;
      if (item.image_url) puntos += 3;
      if (esDemo) puntos -= 15;
      vistos.add(claveNombre);
      candidatos.push({ item, distanciaKm, puntuacion: puntos, enRango });
    }
    candidatos.sort((a, b) => b.puntuacion - a.puntuacion ||
      String(a.item.start_date || '9999').localeCompare(String(b.item.start_date || '9999')));
    // Diversidad: máximo 2 por categoría en la primera pasada.
    const elegidos = [];
    const porCategoria = {};
    for (const c of candidatos) {
      const cat = c.item.category || 'events';
      if ((porCategoria[cat] || 0) >= 2 && elegidos.length < limite) continue;
      porCategoria[cat] = (porCategoria[cat] || 0) + 1;
      elegidos.push(c);
      if (elegidos.length >= limite) break;
    }
    if (elegidos.length < limite) {
      for (const c of candidatos) {
        if (elegidos.length >= limite) break;
        if (!elegidos.includes(c)) elegidos.push(c);
      }
    }
    /* Mezcla evento + lugar: si hay evento en la fecha pedida, al
       menos uno entra aunque los lugares cercanos puntúen más. */
    if (consulta.fecha && elegidos.length && !elegidos.some((c) => !c.item._esLugar && c.enRango)) {
      const evento = candidatos.find((c) => !c.item._esLugar && c.enRango && !elegidos.includes(c));
      if (evento) elegidos[elegidos.length - 1] = evento;
    }
    return { elegidos, total: candidatos.length };
  };

  let relajado = 0;
  let { elegidos, total } = evaluar(0);
  while (elegidos.length < Math.min(3, limite) && relajado < 3) {
    relajado += 1;
    ({ elegidos, total } = evaluar(relajado));
  }
  for (const r of elegidos) r.motivo = motivoGoyGo(r.item, consulta, r.distanciaKm);
  return { resultados: elegidos, total, relajado };
}
/* Fin de recomendarGoyGo (v29) */

/* Inicio de buscarResultadosAsistente */
/* Compatibilidad: búsqueda directa (escalabilidad v28 la mide). */
export function buscarResultadosAsistente(datos, consulta, opciones = {}) {
  const { resultados, total } = recomendarGoyGo(datos, consulta, {
    ...opciones, limite: opciones.limite || 8,
  });
  return { resultados, total };
}
/* Fin de buscarResultadosAsistente */

/* Inicio de memoria de conversación de GoyGo (v29) */
export function crearMemoriaGoyGo() {
  return { consulta: null, mostrados: [], excluidos: [], ultimaRespuesta: null };
}
/* Fin de memoria de conversación de GoyGo (v29) */

/* Inicio de fusionarConsultaGoyGo */
/* Lo nuevo manda; lo que no se dijo se recuerda. "¿Y el domingo?",
   "algo más barato", "más cerca", "con niños mejor" ajustan la
   consulta anterior sin empezar de cero. */
function fusionarConsultaGoyGo(anterior, nueva, hoy) {
  if (!anterior) return nueva;
  const q = normalizarTextoAsistente(nueva.textoOriginal);
  const fusion = { ...anterior, textoOriginal: nueva.textoOriginal };
  const campos = ['intencion', 'fecha', 'rango', 'etiquetaFecha', 'categoria', 'zona',
    'con', 'presupuesto', 'ciudad', 'caminar'];
  for (const campo of campos) if (nueva[campo]) fusion[campo] = nueva[campo];
  if (nueva.familia) { fusion.familia = true; fusion.con = 'familia'; }
  if (nueva.gratis) { fusion.gratis = true; fusion.presupuesto = 'gratis'; }
  if (nueva.cerca) { fusion.cerca = true; fusion.radioKm = nueva.radioKm; }
  if (nueva.noche) fusion.noche = true;
  if (nueva.lluvia) fusion.lluvia = true;
  if (nueva.aireLibre) fusion.aireLibre = true;
  if (nueva.amenidades.length) fusion.amenidades = nueva.amenidades;
  if (nueva.termino) fusion.termino = nueva.termino;
  else if (nueva.categoria || nueva.fecha || nueva.zona) fusion.termino = '';
  // Correcciones explícitas.
  if (contieneGoyGo(q, ['sin ninos', 'solo adultos', 'sin familia'])) { fusion.familia = false; if (fusion.con === 'familia') fusion.con = null; }
  if (contieneGoyGo(q, ['ya no gratis', 'no importa si cuesta', 'aunque cueste'])) { fusion.gratis = false; if (fusion.presupuesto === 'gratis') fusion.presupuesto = null; }
  if (contieneGoyGo(q, ['de dia', 'en el dia', 'temprano'])) fusion.noche = false;
  if (nueva.seguimiento === 'mas-barato') {
    const orden = ['sin-limite', '1500', '700', '300', 'gratis'];
    const actual = orden.indexOf(fusion.presupuesto);
    fusion.presupuesto = orden[Math.min(orden.length - 1, actual < 0 ? 3 : actual + 1)];
    fusion.gratis = fusion.presupuesto === 'gratis';
  }
  if (nueva.seguimiento === 'mas-cerca') {
    fusion.radioKm = fusion.radioKm ? Math.max(1.5, fusion.radioKm * 0.6) : 5;
    if (!fusion.zona) fusion.cerca = true;
  }
  fusion.social = nueva.social;
  fusion.seguimiento = nueva.seguimiento;
  return fusion;
}
/* Fin de fusionarConsultaGoyGo */

/* Inicio de chipsContextualesGoyGo */
/* 3-4 chips según el contexto, nunca el muro genérico. */
function chipsContextualesGoyGo(consulta, hoy) {
  const chips = [];
  const agregar = (etiqueta, texto) => {
    if (chips.length < 4 && !chips.some((c) => c.texto === texto)) chips.push({ etiqueta, texto });
  };
  if (consulta.rango && consulta.rango[0] !== consulta.rango[1]) {
    const sab = fechaDesdeClaveGoyGo(consulta.rango[0]);
    if (sab.getDay() === 6) agregar('¿Y el domingo?', 'y el domingo');
  }
  if (!consulta.gratis) agregar('Algo gratis', 'algo gratis');
  if (consulta.zona || consulta.cerca) agregar('Más cerca', 'más cerca');
  if (!consulta.familia) agregar('Con niños', 'con niños mejor');
  agregar('Otros planes', 'otros');
  agregar('Armar mi Perfect Day', 'ármame el plan');
  return chips.slice(0, 4);
}
/* Fin de chipsContextualesGoyGo */

/* Inicio de mensajeRecomendacionGoyGo */
/* Reconoce lo que la persona dijo, como persona. */
function mensajeRecomendacionGoyGo(consulta, relajado, seguimiento) {
  const cuando = consulta.etiquetaFecha || 'en estos días';
  const donde = consulta.zona ? `, quedándote en ${consulta.zona.etiqueta}` : consulta.cerca ? ', cerca de ti' : '';
  if (seguimiento === 'otros') return `Claro, te dejo otras opciones para ${cuando}${donde}:`;
  if (seguimiento === 'ese-no') return `Va, ese lo quito. Mira estas para ${cuando}${donde}:`;
  if (seguimiento === 'mas-barato') return `¡Va! Más barato, para ${cuando}${donde}:`;
  if (seguimiento === 'mas-cerca') return `Claro, más cerquita${donde || ' de ti'}, para ${cuando}:`;
  if (relajado >= 2 && consulta.gratis) return `Gratis confirmado hay poquito para ${cuando}${donde}, así que te sumo lo más cercano que vale la pena:`;
  if (relajado >= 1 && consulta.categoria) return `Para ${cuando}${donde} esto es lo mejor que tienes cerca, aunque no todo sea justo de eso:`;
  if (relajado >= 3) return `Para ${cuando}${donde} está tranquilo, pero esto cercano sí te conviene:`;
  return `¡Va! ${cuando.charAt(0).toUpperCase()}${cuando.slice(1)}${donde}, esto es lo que más te conviene:`;
}
/* Fin de mensajeRecomendacionGoyGo */

/* Inicio de responderGoyGo (v29) */
/* Una vuelta de conversación completa, pura y probable:
   responderGoyGo(datos, texto, memoria, { hoy, ubicacion }) ->
   { tipo, mensaje, resultados, chips, consulta, memoria } */
export function responderGoyGo(datos, texto, memoria = crearMemoriaGoyGo(), opciones = {}) {
  const hoy = opciones.hoy || new Date();
  const nueva = interpretarConsulta(texto, hoy);
  const memoriaNueva = {
    consulta: memoria?.consulta || null,
    mostrados: [...(memoria?.mostrados || [])],
    excluidos: [...(memoria?.excluidos || [])],
    ultimaRespuesta: memoria?.ultimaRespuesta || null,
  };
  const responder = (tipo, mensaje, resultados = [], chips = [], consulta = memoriaNueva.consulta) => {
    memoriaNueva.ultimaRespuesta = { tipo, mensaje, resultados };
    return { tipo, mensaje, resultados, chips, consulta, memoria: memoriaNueva };
  };
  if (nueva.social === 'saludo') {
    return responder('saludo', '¡Hola! Soy GoyGo 👋 Cuéntame qué plan traes: ¿cuándo sales, por dónde te quedas y con quién vas?',
      [], [{ etiqueta: 'Qué hay hoy', texto: 'qué hay hoy' },
           { etiqueta: 'Este fin de semana', texto: 'este fin de semana qué me recomiendas' },
           { etiqueta: 'Cerca de mí', texto: 'qué hay cerca de mí' },
           { etiqueta: 'Planear mi Perfect Day', texto: 'quiero planear mi día' }]);
  }
  if (nueva.social === 'gracias') {
    return responder('gracias', '¡De nada! Si quieres, te armo el plan completo con lo que te latió.',
      [], [{ etiqueta: 'Armar mi Perfect Day', texto: 'ármame el plan' },
           { etiqueta: 'Otros planes', texto: 'otros' }]);
  }
  if (nueva.social === 'adios') {
    return responder('adios', '¡Nos vemos! Aquí ando cuando quieras salir. 👋', [], []);
  }
  if (nueva.social === 'quien') {
    return responder('quien', 'Soy GoyGo, tu compa de planes en 2DTODAY. Te recomiendo qué hacer en Guadalajara y Jalisco según tu fecha, tu zona y con quién vas.',
      [], [{ etiqueta: 'Qué hay hoy', texto: 'qué hay hoy' },
           { etiqueta: 'Este fin de semana', texto: 'este fin de semana qué me recomiendas' }]);
  }
  if (nueva.social === 'ayuda') {
    return responder('ayuda', 'Cuéntame como a un amigo: «el sábado voy con mi pareja por Chapultepec», «algo gratis con niños mañana» o «me quedo en el centro de Zapopan el próximo fin». Yo te dejo opciones cercanas y, si quieres, te armo tu Perfect Day.',
      [], [{ etiqueta: 'Qué hay hoy', texto: 'qué hay hoy' },
           { etiqueta: 'Algo gratis', texto: 'algo gratis hoy' },
           { etiqueta: 'Con niños', texto: 'planes con niños este fin de semana' }]);
  }
  if (nueva.seguimiento === 'perfectday' && memoriaNueva.consulta) {
    return responder('perfectday', '¡Va! Te llevo esto a tu Perfect Day ya con tu fecha, tu zona y lo que te latió.',
      memoriaNueva.ultimaRespuesta?.resultados || [], [], memoriaNueva.consulta);
  }
  const consulta = fusionarConsultaGoyGo(memoriaNueva.consulta, nueva, hoy);
  if (!consulta.intencion) consulta.intencion = 'recomendar';
  memoriaNueva.consulta = consulta;
  if (nueva.seguimiento === 'otros') {
    memoriaNueva.excluidos = [...new Set([...memoriaNueva.excluidos, ...memoriaNueva.mostrados])];
  }
  if (nueva.seguimiento === 'ese-no' && memoriaNueva.mostrados.length) {
    memoriaNueva.excluidos = [...new Set([...memoriaNueva.excluidos, memoriaNueva.mostrados[0]])];
  }
  if (consulta.cerca && !consulta.zona && !opciones.ubicacion) {
    return responder('ubicacion', '¡Va! Te ubico en el mapa y te muestro lo que tienes a 5 km.',
      [], [], consulta);
  }
  const { resultados, relajado } = recomendarGoyGo(datos, consulta, {
    hoy, ubicacion: opciones.ubicacion || null,
    limite: opciones.limite || 5, excluirIds: memoriaNueva.excluidos,
  });
  memoriaNueva.mostrados = resultados.map((r) => String(r.item.id ?? r.item.name));
  const mensaje = resultados.length
    ? mensajeRecomendacionGoyGo(consulta, relajado, nueva.seguimiento)
    : 'Cuéntame un poquito más: ¿qué día sales y por qué zona vas a andar? Con eso te dejo opciones cercanas.';
  return responder('resultados', mensaje, resultados,
    resultados.length ? chipsContextualesGoyGo(consulta, hoy) : [
      { etiqueta: 'Qué hay hoy', texto: 'qué hay hoy' },
      { etiqueta: 'Este fin de semana', texto: 'este fin de semana qué me recomiendas' },
      { etiqueta: 'Cerca de mí', texto: 'qué hay cerca de mí' },
    ], consulta);
}
/* Fin de responderGoyGo (v29) */

/* Inicio de urlPerfectDayAsistente */
/* Enlace relativo a perfectday/ prellenado con fecha real (ISO),
   zona con coordenadas, interés, compañía, presupuesto, amenidades
   e ids mostrados. Rutas relativas: Laragon, GitHub y Vercel. */
export function urlPerfectDayAsistente(consulta, resultados, base = 'perfectday/') {
  const params = new URLSearchParams();
  params.set('desde', 'asistente');
  if (consulta?.rango?.[0]) params.set('fecha', consulta.rango[0]);
  else if (consulta?.fecha) params.set('fecha', consulta.fecha);
  if (consulta?.rango?.[1] && consulta.rango[1] !== consulta.rango[0]) params.set('hasta', consulta.rango[1]);
  if (consulta?.categoria) params.set('interes', consulta.categoria);
  if (consulta?.con) params.set('con', consulta.con);
  else if (consulta?.familia) params.set('con', 'familia');
  if (consulta?.presupuesto) params.set('presupuesto', consulta.presupuesto);
  else if (consulta?.gratis) params.set('presupuesto', 'gratis');
  if (consulta?.ciudad) params.set('ciudad', consulta.ciudad);
  if (consulta?.zona) {
    params.set('zona', consulta.zona.etiqueta);
    params.set('lat', String(consulta.zona.lat));
    params.set('lng', String(consulta.zona.lng));
  }
  if (consulta?.cerca) params.set('cerca', '1');
  if (consulta?.amenidades?.length) params.set('amenidades', consulta.amenidades.join(','));
  const ids = (resultados || []).map((r) => r.item?.id).filter(Boolean).slice(0, 8);
  if (ids.length) params.set('ids', ids.join(','));
  return `${base}?${params.toString()}`;
}
/* Fin de urlPerfectDayAsistente */

/* ---------- Interfaz: burbuja + panel conversacional ---------- */
let contextoAsistente = null;
let asistenteIniciado = false;
let planEnCurso = null;
let memoriaConversacion = crearMemoriaGoyGo();
let ultimaConsultaGoyGo = null;
let ultimosResultadosGoyGo = [];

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
function botonesAsistente(botones) {
  const { mensajes } = elementosAsistente();
  if (!mensajes || !botones.length) return;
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

/* Inicio de chipsDeRespuestaGoyGo */
/* Chips contextuales de la respuesta: cada uno sigue la conversación. */
function chipsDeRespuestaGoyGo(chips) {
  botonesAsistente((chips || []).map((chip) => ({
    etiqueta: chip.etiqueta,
    destacado: chip.texto === 'ármame el plan',
    accion: () => { mensajeUsuarioAsistente(chip.etiqueta); responderConsultaAsistente(chip.texto); },
  })));
}
/* Fin de chipsDeRespuestaGoyGo */

/* Inicio de flujoPlanearAsistente */
/* Planear = una pregunta a la vez; al final entra a la misma
   conversación (memoria + recomendaciones + Perfect Day). */
function flujoPlanearAsistente() {
  mensajeUsuarioAsistente('Planear un viaje');
  planEnCurso = { fecha: null, con: null, presupuesto: null };
  mensajeBotAsistente('¡Va! ¿Cuándo quieres salir?');
  const interes = (nombre, texto) => ({
    etiqueta: nombre,
    accion: () => {
      mensajeUsuarioAsistente(nombre);
      const hoy = new Date();
      const consulta = interpretarConsulta(texto, hoy);
      if (planEnCurso?.fecha) {
        const fecha = detectarFechaGoyGo(planEnCurso.fecha, hoy);
        if (fecha) { consulta.fecha = fecha.codigo; consulta.rango = fecha.rango; consulta.etiquetaFecha = fecha.etiqueta; }
      }
      consulta.con = planEnCurso?.con || consulta.con;
      consulta.presupuesto = planEnCurso?.presupuesto || consulta.presupuesto;
      if (consulta.presupuesto === 'gratis') consulta.gratis = true;
      if (consulta.con === 'familia') consulta.familia = true;
      consulta.intencion = 'planear';
      planEnCurso = null;
      memoriaConversacion.consulta = consulta;
      memoriaConversacion.excluidos = [];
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
      interes('De todo un poco', 'qué me recomiendas'),
    ]);
  };
  const presupuesto = (etiqueta, valor) => ({
    etiqueta,
    accion: () => { mensajeUsuarioAsistente(etiqueta); planEnCurso.presupuesto = valor; preguntarInteres(); },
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
    accion: () => { mensajeUsuarioAsistente(etiqueta); planEnCurso.con = valor; preguntarPresupuesto(); },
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
    cuando('Mañana', 'mañana'),
    cuando('Fin de semana', 'este fin de semana'),
    cuando('Próximos 7 días', 'próximos días'),
  ]);
}
/* Fin de flujoPlanearAsistente */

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
    item.start_date && !item._esLugar ? `${etiquetaDiaGoyGo(item.start_date)}${item.start_time && item.start_time !== '00:00' ? ` · ${item.start_time}` : ''}` : '',
    item.venue_name || item.venue_city || '',
  ].filter(Boolean).join(' · ');
  boton.innerHTML = `
    <span class="asistente-resultado-media" style="background:${escaparHtmlAsistente(item.color || '#1D6A5E')}22">
      ${imagen ? `<img src="${escaparHtmlAsistente(imagen)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
        : iconoPinCategoriaHTML(catOf(item.category))}
    </span>
    <span class="asistente-resultado-texto">
      <b>${escaparHtmlAsistente(item.name || item.title || '')}</b>
      <small>${escaparHtmlAsistente(meta)}</small>
      ${resultado.motivo ? `<small class="asistente-resultado-motivo">${escaparHtmlAsistente(resultado.motivo)}</small>` : ''}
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

/* Inicio de botonPerfectDayGoyGo */
function botonPerfectDayGoyGo(consulta, resultados) {
  const { mensajes } = elementosAsistente();
  if (!mensajes) return;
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
  mensajes.appendChild(acciones);
  desplazarMensajesAsistente();
}
/* Fin de botonPerfectDayGoyGo */

/* Inicio de mostrarResultadosAsistente */
function mostrarResultadosAsistente(consulta) {
  const datos = contextoAsistente?.obtenerDatos?.() || {};
  const ubicacion = contextoAsistente?.obtenerUbicacion?.() || null;
  const { resultados, relajado } = recomendarGoyGo(datos, consulta, { ubicacion, limite: 5 });
  ultimaConsultaGoyGo = consulta;
  ultimosResultadosGoyGo = resultados;
  memoriaConversacion.mostrados = resultados.map((r) => String(r.item.id ?? r.item.name));
  mensajeBotAsistente(escaparHtmlAsistente(mensajeRecomendacionGoyGo(consulta, relajado, null)));
  const { mensajes } = elementosAsistente();
  const lista = document.createElement('div');
  lista.className = 'asistente-resultados';
  for (const resultado of resultados) lista.appendChild(tarjetaResultadoAsistente(resultado));
  mensajes?.appendChild(lista);
  if (resultados.length) botonPerfectDayGoyGo(consulta, resultados);
  chipsDeRespuestaGoyGo(chipsContextualesGoyGo(consulta, new Date()));
}
/* Fin de mostrarResultadosAsistente */

/* Inicio de responderConsultaAsistente (v29) */
/* Toda frase entra a la conversación con memoria: nada de fallback
   genérico ni muro de chips. */
function responderConsultaAsistente(texto) {
  const datos = contextoAsistente?.obtenerDatos?.() || {};
  const ubicacion = contextoAsistente?.obtenerUbicacion?.() || null;
  const respuesta = responderGoyGo(datos, texto, memoriaConversacion, { ubicacion });
  memoriaConversacion = respuesta.memoria;
  if (respuesta.tipo === 'ubicacion') {
    mensajeBotAsistente(escaparHtmlAsistente(respuesta.mensaje));
    cerrarAsistente();
    contextoAsistente?.buscarCercaDeMi?.();
    return;
  }
  if (respuesta.tipo === 'perfectday') {
    mensajeBotAsistente(escaparHtmlAsistente(respuesta.mensaje));
    botonPerfectDayGoyGo(respuesta.consulta, respuesta.resultados?.length ? respuesta.resultados : ultimosResultadosGoyGo);
    return;
  }
  mensajeBotAsistente(escaparHtmlAsistente(respuesta.mensaje));
  if (respuesta.resultados.length) {
    ultimaConsultaGoyGo = respuesta.consulta;
    ultimosResultadosGoyGo = respuesta.resultados;
    const { mensajes } = elementosAsistente();
    const lista = document.createElement('div');
    lista.className = 'asistente-resultados';
    for (const resultado of respuesta.resultados) lista.appendChild(tarjetaResultadoAsistente(resultado));
    mensajes?.appendChild(lista);
    mensajeBotAsistente('¿Te late alguno? Tócalo para verlo en el mapa, o te armo el día completo.');
    botonPerfectDayGoyGo(respuesta.consulta, respuesta.resultados);
  }
  chipsDeRespuestaGoyGo(respuesta.chips);
}
/* Fin de responderConsultaAsistente (v29) */

/* Inicio de abrirAsistente */
export function abrirAsistente() {
  const { panel, burbuja, saludo, mensajes, entrada } = elementosAsistente();
  if (!panel) return;
  contextoAsistente?.cerrarOtrosPaneles?.('asistente');
  if (saludo) saludo.hidden = true;
  panel.classList.add('open');
  burbuja?.setAttribute('aria-expanded', 'true');
  if (mensajes && !mensajes.childElementCount) {
    mensajeBotAsistente('¡Hola! Soy <b>GoyGo</b> 👋 Cuéntame qué plan traes: ¿cuándo sales, por dónde te quedas y con quién vas?');
    botonesAsistente([
      { etiqueta: 'Qué hay hoy', icono: 'explore', destacado: true, accion: () => { mensajeUsuarioAsistente('Qué hay hoy'); responderConsultaAsistente('qué hay hoy'); } },
      { etiqueta: 'Este fin de semana', accion: () => { mensajeUsuarioAsistente('Este fin de semana'); responderConsultaAsistente('este fin de semana qué me recomiendas'); } },
      { etiqueta: 'Cerca de mí', accion: () => { mensajeUsuarioAsistente('Cerca de mí'); responderConsultaAsistente('qué hay cerca de mí'); } },
      { etiqueta: 'Planear un viaje', icono: 'favorite', accion: () => flujoPlanearAsistente() },
    ]);
  }
  desplazarMensajesAsistente();
  if (window.innerWidth >= 768) entrada?.focus({ preventScroll: true });
}
/* Fin de abrirAsistente */

/* Inicio de iniciarAsistente */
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
