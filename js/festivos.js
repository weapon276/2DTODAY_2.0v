/* festivos.js — temas dinámicos de días festivos, reglas EXACTAS del original
   (2dtoday.com.mx / cintia-main). No se inventaron fechas.
   Adaptación v2: el mapa es MapLibre con estilo propio, así que el tema
   festivo tiñe splash/banner/confetti/UI y NO usa el estilo de Google. */
let currentLang = 'es';
/* Inicio de setFestiveLang */
export function setFestiveLang(l){ currentLang=l||'es'; }
/* Fin de setFestiveLang */
export const FESTIVE_THEMES = {
  default: {
    id: 'default', name: '2DTODAY', icon: 'location_city',
    greeting: { es: 'Buenos días', en: 'Good morning' },
    subtitle: { es: 'Descubre eventos en Guadalajara', en: 'Discover museums and events in Guadalajara' },
    colors: { splashFrom: '#FDFBF7', splashMid: '#FDFBF7', splashTo: '#FDFBF7', primary: '#1D6A5E', accent: '#E91E63',
      map: { water: '#c9e4de', park: '#e5f5e0', highway: '#dadada', road: '#ffffff', geometry: '#f5f5f5', text: '#616161' } },
    confetti: false, banner: null
  },
  reyes: {
    id: 'reyes', name: 'Día de Reyes', icon: 'cake',
    greeting: { es: '¡Feliz Día de Reyes!', en: 'Happy Three Kings Day!' },
    subtitle: { es: 'Celebra la magia de los Reyes Magos en Guadalajara', en: 'Celebrate the magic of the Three Kings' },
    colors: { splashFrom: '#1E3A8A', splashMid: '#F59E0B', splashTo: '#DC2626', primary: '#B45309', accent: '#DC2626',
      map: { water: '#bfdbfe', park: '#fef3c7', highway: '#fcd34d', road: '#fffbeb', geometry: '#fef9e7', text: '#92400e' } },
    confetti: ['#F59E0B', '#DC2626', '#1E3A8A', '#FBBF24'],
    banner: { es: '👑 Día de Reyes · 6 de enero', en: '👑 Three Kings Day · January 6' }
  },
  candelaria: {
    id: 'candelaria', name: 'Día de la Candelaria', icon: 'local_florist',
    greeting: { es: '¡Feliz Día de la Candelaria!', en: 'Happy Candlemas!' },
    subtitle: { es: 'Celebra la tradición de la Candelaria en Guadalajara', en: 'Celebrate the Candlemas tradition' },
    colors: { splashFrom: '#0E7490', splashMid: '#F59E0B', splashTo: '#FEF3C7', primary: '#0E7490', accent: '#F59E0B',
      map: { water: '#a5f3fc', park: '#fef3c7', highway: '#fde68a', road: '#ecfeff', geometry: '#f0fdfa', text: '#155e75' } },
    confetti: ['#0E7490', '#F59E0B', '#FEF3C7', '#FBBF24'],
    banner: { es: '🕯️ Día de la Candelaria · 2 de febrero', en: '🕯️ Candlemas · February 2' }
  },
  constitucion: {
    id: 'constitucion', name: 'Día de la Constitución', icon: 'gavel',
    greeting: { es: 'Día de la Constitución', en: 'Constitution Day' },
    subtitle: { es: 'Conmemoramos la Constitución de 1917', en: 'Commemorating the 1917 Constitution' },
    colors: { splashFrom: '#1E40AF', splashMid: '#DC2626', splashTo: '#FFFFFF', primary: '#1E40AF', accent: '#DC2626',
      map: { water: '#bfdbfe', park: '#dbeafe', highway: '#fca5a5', road: '#eff6ff', geometry: '#eff6ff', text: '#1e3a8a' } },
    confetti: ['#1E40AF', '#DC2626', '#FFFFFF', '#10B981'],
    banner: { es: '📜 Día de la Constitución · 5 de febrero', en: '📜 Constitution Day · February 5' }
  },
  san_valentin: {
    id: 'san_valentin', name: 'San Valentín', icon: 'favorite',
    greeting: { es: '¡Feliz San Valentín!', en: "Happy Valentine's Day!" },
    subtitle: { es: 'Los mejores planes románticos en Guadalajara', en: 'The best romantic plans in Guadalajara' },
    colors: { splashFrom: '#BE123C', splashMid: '#EC4899', splashTo: '#F472B6', primary: '#DB2777', accent: '#F43F5E',
      map: { water: '#fbcfe8', park: '#fce7f3', highway: '#f9a8d4', road: '#fdf2f8', geometry: '#fff1f2', text: '#9f1239' } },
    confetti: ['#EC4899', '#F43F5E', '#FB7185', '#FDA4AF', '#FECDD3'],
    banner: { es: '💕 San Valentín · 14 de febrero', en: "💕 Valentine's Day · February 14" }
  },
  carnaval: {
    id: 'carnaval', name: 'Carnaval', icon: 'celebration',
    greeting: { es: '¡Feliz Carnaval!', en: 'Happy Carnival!' },
    subtitle: { es: 'Vive la fiesta y el color del Carnaval tapatío', en: 'Live the party and color of Carnival' },
    colors: { splashFrom: '#7C3AED', splashMid: '#F59E0B', splashTo: '#EC4899', primary: '#7C3AED', accent: '#F59E0B',
      map: { water: '#c4b5fd', park: '#fef3c7', highway: '#fcd34d', road: '#faf5ff', geometry: '#f3e8ff', text: '#6b21a8' } },
    confetti: ['#7C3AED', '#F59E0B', '#EC4899', '#06B6D4', '#10B981'],
    banner: { es: '🎭 Carnaval · Fecha variable', en: '🎭 Carnival · Variable date' }
  },
  juarez: {
    id: 'juarez', name: 'Natalicio de Benito Juárez', icon: 'account_balance',
    greeting: { es: 'Natalicio de Benito Juárez', en: 'Benito Juárez Birthday' },
    subtitle: { es: 'Conmemoramos al Benemérito de las Américas', en: 'Commemorating the Benemérito de las Américas' },
    colors: { splashFrom: '#7C2D12', splashMid: '#F59E0B', splashTo: '#FEF3C7', primary: '#7C2D12', accent: '#F59E0B',
      map: { water: '#fed7aa', park: '#fef3c7', highway: '#fcd34d', road: '#fffbeb', geometry: '#fff7ed', text: '#7c2d12' } },
    confetti: ['#7C2D12', '#F59E0B', '#FDE68A', '#DC2626'],
    banner: { es: '🏛️ Natalicio de Benito Juárez · 21 de marzo', en: '🏛️ Benito Juárez Birthday · March 21' }
  },
  dia_nino: {
    id: 'dia_nino', name: 'Día del Niño', icon: 'child_care',
    greeting: { es: '¡Feliz Día del Niño!', en: "Happy Children's Day!" },
    subtitle: { es: 'Planes divertidos para los más pequeños', en: 'Fun plans for the little ones' },
    colors: { splashFrom: '#06B6D4', splashMid: '#F59E0B', splashTo: '#EC4899', primary: '#0891B2', accent: '#F59E0B',
      map: { water: '#a5f3fc', park: '#d1fae5', highway: '#fde68a', road: '#f0fdfa', geometry: '#ecfeff', text: '#155e75' } },
    confetti: ['#06B6D4', '#F59E0B', '#EC4899', '#10B981', '#8B5CF6', '#F43F5E'],
    banner: { es: '🎈 Día del Niño · 30 de abril', en: "🎈 Children's Day · April 30" }
  },
  trabajo: {
    id: 'trabajo', name: 'Día del Trabajo', icon: 'engineering',
    greeting: { es: 'Día del Trabajo', en: 'Labor Day' },
    subtitle: { es: 'Reconocemos a quienes construyen México', en: 'Honoring those who build Mexico' },
    colors: { splashFrom: '#B91C1C', splashMid: '#F59E0B', splashTo: '#FEF3C7', primary: '#B91C1C', accent: '#F59E0B',
      map: { water: '#fecaca', park: '#fef3c7', highway: '#fcd34d', road: '#fef2f2', geometry: '#fef2f2', text: '#7f1d1d' } },
    confetti: ['#B91C1C', '#F59E0B', '#FDE68A', '#DC2626'],
    banner: { es: '🛠️ Día del Trabajo · 1 de mayo', en: '🛠️ Labor Day · May 1' }
  },
  batalla_puebla: {
    id: 'batalla_puebla', name: 'Batalla de Puebla', icon: 'military_tech',
    greeting: { es: 'Conmemoración de la Batalla de Puebla', en: 'Battle of Puebla Commemoration' },
    subtitle: { es: 'Honramos la histórica victoria de 1862', en: 'Honoring the historic victory of 1862' },
    colors: { splashFrom: '#065F46', splashMid: '#DC2626', splashTo: '#FEF3C7', primary: '#065F46', accent: '#DC2626',
      map: { water: '#a7f3d0', park: '#fef3c7', highway: '#fca5a5', road: '#f0fdf4', geometry: '#ecfdf5', text: '#065f46' } },
    confetti: ['#065F46', '#DC2626', '#FEF3C7', '#10B981'],
    banner: { es: '⚔️ Batalla de Puebla · 5 de mayo', en: '⚔️ Battle of Puebla · May 5' }
  },
  dia_madre: {
    id: 'dia_madre', name: 'Día de las Madres', icon: 'local_florist',
    greeting: { es: '¡Feliz Día de las Madres!', en: "Happy Mother's Day!" },
    subtitle: { es: 'Celebra a mamá con los mejores planes', en: 'Celebrate mom with the best plans' },
    colors: { splashFrom: '#BE185D', splashMid: '#F472B6', splashTo: '#FBCFE8', primary: '#BE185D', accent: '#EC4899',
      map: { water: '#fbcfe8', park: '#fce7f3', highway: '#f9a8d4', road: '#fdf2f8', geometry: '#fff1f2', text: '#831843' } },
    confetti: ['#EC4899', '#F472B6', '#FBCFE8', '#BE185D', '#FDA4AF'],
    banner: { es: '🌹 Día de las Madres · 10 de mayo', en: "🌹 Mother's Day · May 10" }
  },
  dia_padre: {
    id: 'dia_padre', name: 'Día del Padre', icon: 'sports_bar',
    greeting: { es: '¡Feliz Día del Padre!', en: "Happy Father's Day!" },
    subtitle: { es: 'Celebra a papá con los mejores planes', en: 'Celebrate dad with the best plans' },
    colors: { splashFrom: '#1E40AF', splashMid: '#3B82F6', splashTo: '#60A5FA', primary: '#1E40AF', accent: '#3B82F6',
      map: { water: '#bfdbfe', park: '#dbeafe', highway: '#93c5fd', road: '#eff6ff', geometry: '#eff6ff', text: '#1e3a8a' } },
    confetti: ['#1E40AF', '#3B82F6', '#60A5FA', '#93C5FD', '#BFDBFE'],
    banner: { es: '👔 Día del Padre · 3er domingo de junio', en: "👔 Father's Day · 3rd Sunday of June" }
  },
  independencia: {
    id: 'independencia', name: 'Independencia de México', icon: 'flag',
    greeting: { es: '¡Viva México!', en: 'Viva Mexico!' },
    subtitle: { es: 'Celebra la Independencia de México en Guadalajara', en: "Celebrate Mexico's Independence" },
    colors: { splashFrom: '#006847', splashMid: '#CE1126', splashTo: '#FFFFFF', primary: '#006847', accent: '#CE1126',
      map: { water: '#a7f3d0', park: '#d1fae5', highway: '#fca5a5', road: '#f0fdf4', geometry: '#ecfdf5', text: '#065f46' } },
    confetti: ['#006847', '#CE1126', '#FFFFFF', '#10B981', '#EF4444'],
    banner: { es: '🇲🇽 Independencia de México · 15-16 de septiembre', en: "🇲🇽 Mexico's Independence · Sep 15-16" }
  },
  halloween: {
    id: 'halloween', name: 'Halloween', icon: 'skull',
    greeting: { es: '¡Feliz Halloween!', en: 'Happy Halloween!' },
    subtitle: { es: 'Los planes más escalofriantes en Guadalajara', en: 'The spookiest plans in Guadalajara' },
    colors: { splashFrom: '#1A1A1A', splashMid: '#EA580C', splashTo: '#7C2D12', primary: '#EA580C', accent: '#A855F7',
      map: { water: '#1f2937', park: '#292524', highway: '#b45309', road: '#57534e', geometry: '#1a1a1a', text: '#d4d4d8' } },
    confetti: ['#EA580C', '#A855F7', '#1A1A1A', '#10B981', '#F59E0B'],
    banner: { es: '🎃 Halloween · 31 de octubre', en: '🎃 Halloween · October 31' },
    darkMap: true
  },
  dia_muertos: {
    id: 'dia_muertos', name: 'Día de Muertos', icon: 'local_florist',
    greeting: { es: '¡Feliz Día de Muertos!', en: 'Happy Day of the Dead!' },
    subtitle: { es: 'Celebra la tradición más hermosa de México', en: "Celebrate Mexico's most beautiful tradition" },
    colors: { splashFrom: '#1E1B4B', splashMid: '#7C2D12', splashTo: '#EA580C', primary: '#C2410C', accent: '#F97316',
      map: { water: '#312e81', park: '#422006', highway: '#ea580c', road: '#57534e', geometry: '#1e1b4b', text: '#fed7aa' } },
    confetti: ['#F97316', '#FBBF24', '#C2410C', '#EC4899', '#8B5CF6', '#FDE047'],
    banner: { es: '💀 Día de Muertos 💀', en: '💀 Day of the Dead 💀' },
    darkMap: true
  },
  revolucion: {
    id: 'revolucion', name: 'Revolución Mexicana', icon: 'history_edu',
    greeting: { es: 'Día de la Revolución Mexicana', en: 'Mexican Revolution Day' },
    subtitle: { es: 'Conmemoramos el inicio de la Revolución de 1910', en: 'Commemorating the 1910 Revolution' },
    colors: { splashFrom: '#7C2D12', splashMid: '#DC2626', splashTo: '#FEF3C7', primary: '#7C2D12', accent: '#DC2626',
      map: { water: '#fed7aa', park: '#fef3c7', highway: '#fca5a5', road: '#fffbeb', geometry: '#fff7ed', text: '#7c2d12' } },
    confetti: ['#7C2D12', '#DC2626', '#F59E0B', '#FDE68A', '#065F46'],
    banner: { es: '🎖️ Revolución Mexicana 🎖️', en: '🎖️ Mexican Revolution 🎖️' }
  },
  posadas: {
    id: 'navidad', name: 'Navidad', icon: 'celebration',
    greeting: { es: '¡Feliz Navidad!', en: 'Merry Christmas!' },
    subtitle: { es: 'Vive la magia navideña en Guadalajara', en: 'Live the Christmas magic in Guadalajara' },
    colors: { splashFrom: '#065F46', splashMid: '#DC2626', splashTo: '#F59E0B', primary: '#047857', accent: '#DC2626',
      map: { water: '#a7f3d0', park: '#d1fae5', highway: '#fca5a5', road: '#fef2f2', geometry: '#f0fdf4', text: '#065f46' } },
    confetti: ['#DC2626', '#10B981', '#F59E0B', '#FFFFFF', '#065F46', '#FDE047'],
    banner: { es: '🎄 Felices fiestas· Te desea 2DTODAY 🎄', en: '🎄 Felices fiestas· Te desea 2DTODAY 🎄' }
  },
  navidad: {
    id: 'navidad', name: 'Navidad', icon: 'celebration',
    greeting: { es: '¡Feliz Navidad!', en: 'Merry Christmas!' },
    subtitle: { es: 'Vive la magia navideña en Guadalajara', en: 'Live the Christmas magic in Guadalajara' },
    colors: { splashFrom: '#065F46', splashMid: '#DC2626', splashTo: '#F59E0B', primary: '#047857', accent: '#DC2626',
      map: { water: '#a7f3d0', park: '#d1fae5', highway: '#fca5a5', road: '#fef2f2', geometry: '#f0fdf4', text: '#065f46' } },
    confetti: ['#DC2626', '#10B981', '#F59E0B', '#FFFFFF', '#065F46', '#FDE047'],
    banner: { es: '🎄 Feliz Navidad · Te desea 2DTODAY', en: '🎄 Christmas · Dec 24-25' }
  },
  ano_nuevo: {
    id: 'ano_nuevo', name: 'Año Nuevo', icon: 'auto_awesome',
    greeting: { es: '¡Feliz Año Nuevo!', en: 'Happy New Year!' },
    subtitle: { es: 'Comienza el año con los mejores planes', en: 'Start the year with the best plans' },
    colors: { splashFrom: '#1E1B4B', splashMid: '#7C3AED', splashTo: '#F59E0B', primary: '#7C3AED', accent: '#F59E0B',
      map: { water: '#c4b5fd', park: '#fef3c7', highway: '#fcd34d', road: '#faf5ff', geometry: '#f3e8ff', text: '#4c1d95' } },
    confetti: ['#F59E0B', '#7C3AED', '#EC4899', '#06B6D4', '#10B981', '#FDE047'],
    banner: { es: '🎆 Feliz Año Nuevo', en: '🎆 New Year · Dec 31 - Jan 1' }
  },
  revolucion: {
    id: 'revolucion', name: 'Revolución Mexicana', icon: 'history_edu',
    greeting: { es: 'Día de la Revolución Mexicana', en: 'Mexican Revolution Day' },
    subtitle: { es: 'Conmemoramos el inicio de la Revolución de 1910', en: 'Commemorating the 1910 Revolution' },
    colors: {
      // Splash: verde bandera → hueso/manta → rojo bandera
      splashFrom: '#006847',   // Verde patrio
      splashMid:  '#F5EFE0',   // Hueso / manta blanca
      splashTo:   '#CE1126',   // Rojo patrio
      primary:    '#006847',   // Verde (UI principal)
      accent:     '#CE1126',   // Rojo (acentos y botones)

      map: {
        // Tonos tierra + patrios mezclados
        water:    '#a7f3d0',   // Verde claro
        park:     '#d1fae5',   // Verde más claro
        highway:  '#fca5a5',   // Rojo suave
        road:     '#ffffff',   // Blanco
        geometry: '#f0fdf4',   // Fondo verde muy claro
        text:     '#065f46'    // Verde oscuro para texto
      }
    },
    confetti: [
      '#006847', // verde patrio
      '#FFFFFF', // blanco
      '#CE1126', // rojo patrio
    ],
    banner: {
      es: '🎖️ Revolución Mexicana 🎖️',
      en: '🎖️ Mexican Revolution 🎖️'
    }
  },
       posadas: {
    id: 'posadas', name: 'Posadas Navideñas', icon: 'night_shelter',
    greeting: { es: '¡Felices Posadas!', en: 'Happy Posadas!' },
    subtitle: { es: 'Vive la magia y la unión en esta Navidad', en: 'Live the magic and union this Christmas' },
    colors: { 
      splashFrom: '#065F46', splashMid: '#DC2626', splashTo: '#F59E0B', 
      primary: '#047857', accent: '#DC2626',
      map: { water: '#a7f3d0', park: '#d1fae5', highway: '#fca5a5', road: '#fef2f2', geometry: '#f0fdf4', text: '#065f46' } 
    },
particleType: 'snow',
confetti: ['#FFFFFF', '#F1F5F9', '#FDE047', '#F87171', '#10B981', '#93C5FD'], // Blanco puro, Blanco humo, Dorado, Rojo Santa, Verde Pino, Azul hielo
banner: { es: '🎄 Felices fiestas· Te desea 2DTODAY 🎄', en: '🎅 Merry Christmas · 2DTODAY' }
  },
  navidad: {
    id: 'navidad', name: 'Navidad', icon: 'celebration',
    greeting: { es: '¡Feliz Navidad!', en: 'Merry Christmas!' },
    subtitle: { es: 'Vive la magia navideña en Guadalajara', en: 'Live the Christmas magic in Guadalajara' },
    colors: { 
      splashFrom: '#065F46', splashMid: '#DC2626', splashTo: '#F59E0B', 
      primary: '#047857', accent: '#DC2626',
      map: { water: '#a7f3d0', park: '#d1fae5', highway: '#fca5a5', road: '#fef2f2', geometry: '#f0fdf4', text: '#065f46' } 
    },
particleType: 'snow',
confetti: ['#FFFFFF', '#F1F5F9', '#FDE047', '#F87171', '#10B981', '#93C5FD'], // Blanco puro, Blanco humo, Dorado, Rojo Santa, Verde Pino, Azul hielo
banner: { es: '🎅 Feliz Navidad · Te desea 2DTODAY', en: '🎅 Merry Christmas · 2DTODAY' }
  },
};


let currentFestiveTheme = FESTIVE_THEMES.default;
/* Inicio de getCurrentFestiveTheme */
export function getCurrentFestiveTheme(){ return currentFestiveTheme; }
/* Fin de getCurrentFestiveTheme */
/* Inicio de getTheme */
export function getTheme(key) {
  return FESTIVE_THEMES[key] || FESTIVE_THEMES.default;
}
/* Fin de getTheme */

/* Inicio de getNthWeekdayOfMonth */
export function getNthWeekdayOfMonth(year, month, weekday, nth) {
  const firstDay = new Date(year, month, 1);
  let dayOffset = (weekday - firstDay.getDay() + 7) % 7;
  const day = 1 + dayOffset + (nth - 1) * 7;
  return new Date(year, month, day);
}
/* Fin de getNthWeekdayOfMonth */

/**
 * IMPORTANTE: getMonth() es 0-indexado.
 * 0=Enero, 1=Febrero, 2=Marzo, 3=Abril, 4=Mayo, 5=Junio,
 * 6=Julio, 7=Agosto, 8=Septiembre, 9=Octubre, 10=Noviembre, 11=Diciembre
 */
/* Inicio de detectFestiveTheme */
export function detectFestiveTheme(fecha = new Date()) {
  const now = fecha instanceof Date ? fecha : new Date(fecha);
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexado
  const date = now.getDate();

   // ---- ENERO (month 0) ----
  if (month === 0 && date >= 1 && date <= 5) return getTheme('ano_nuevo');
  if (month === 0 && date >= 6 && date <= 8) return getTheme('reyes');

  // ---- FEBRERO (month 1) ----
  if (month === 1 && date >= 1 && date <= 3) return getTheme('candelaria');
  // Día de la Constitución: primer lunes de febrero
  const firstMondayFeb = getNthWeekdayOfMonth(year, 1, 1, 1);
  if (month === 1 && date === firstMondayFeb.getDate()) return getTheme('constitucion');
  if (month === 1 && date >= 7 && date <= 15) return getTheme('san_valentin');
  if (month === 1 && date >= 20) return getTheme('carnaval');

  // ---- MARZO (month 2) ----
  if (month === 2 && date <= 5) return getTheme('carnaval');
  // Natalicio de Benito Juárez: tercer lunes de marzo
  const thirdMondayMar = getNthWeekdayOfMonth(year, 2, 1, 3);
  if (month === 2 && date === thirdMondayMar.getDate()) return getTheme('juarez');

  // ---- ABRIL (month 3) ----
  // Día del Niño: 30 de abril (mes 3) o 1-2 de mayo (mes 4)
  if ((month === 3 && date >= 28) || (month === 4 && date <= 2)) return getTheme('dia_nino');

  // ---- MAYO (month 4) ----
  if (month === 4 && date === 1) return getTheme('trabajo');
  if (month === 4 && date === 5) return getTheme('batalla_puebla');
  if (month === 4 && date >= 8 && date <= 12) return getTheme('dia_madre');

  // ---- JUNIO (month 5) ----
  const thirdSundayJun = getNthWeekdayOfMonth(year, 5, 0, 3);
  const fatherDayDate = thirdSundayJun.getDate();
  if (month === 5 && date >= fatherDayDate - 3 && date <= fatherDayDate + 2) return getTheme('dia_padre');

  // ---- SEPTIEMBRE (month 8) ----
  if (month === 8 && date >= 15 && date <= 17) return getTheme('independencia');

  // ---- OCTUBRE (month 9) ----
  if (month === 9 && date >= 28 && date <= 31) return getTheme('halloween');

  // ---- NOVIEMBRE (month 10) ----
  if (month === 10 && date >= 1 && date <= 2) return getTheme('dia_muertos');
  
  // Día de la Revolución Mexicana: tercer lunes de noviembre
  const thirdMondayNov = getNthWeekdayOfMonth(year, 10, 1, 3);
  if (month === 10 && date === thirdMondayNov.getDate()) return getTheme('revolucion');

  // ---- DICIEMBRE (month 11) ----
  if (month === 11 && date >= 5 && date <= 23) return getTheme('posadas');
  if (month === 11 && date >= 24 && date <= 26) return getTheme('navidad');
  if (month === 11 && date >= 27) return getTheme('ano_nuevo');

  return FESTIVE_THEMES.default;
}
/* Fin de detectFestiveTheme */

/* Inicio de applyFestiveTheme */
export function applyFestiveTheme(theme) {
  // ⬇️ GUARD: si llega undefined/null/objeto inválido, usamos default
  if (!theme || !theme.colors) theme = FESTIVE_THEMES.default;

  currentFestiveTheme = theme;
  const html = document.documentElement;
  const colors = theme.colors;

 
  html.setAttribute('data-festive', theme.id || 'default');
  // ⬆️ Para que el CSS del splash pueda hacer html[data-festive="revolucion"]

  html.style.setProperty('--festive-splash-from', colors.splashFrom);
  html.style.setProperty('--festive-splash-mid', colors.splashMid);
  html.style.setProperty('--festive-splash-to', colors.splashTo);
  html.style.setProperty('--festive-primary', colors.primary);
  html.style.setProperty('--festive-accent', colors.accent);
  html.style.setProperty('--festive-secondary', colors.splashTo || colors.accent);
  html.style.setProperty('--festive-soft', colors.map?.park || colors.splashTo || '#FDFBF7');
  html.style.setProperty('--festive-map-water', colors.map?.water || '#E3F2FD');
  html.style.setProperty('--festive-map-park', colors.map?.park || '#B2F2BB');
  html.style.setProperty('--festive-map-road', colors.map?.highway || colors.accent);
  const metaTema = document.querySelector('meta[name="theme-color"]');
  if (metaTema) metaTema.setAttribute('content', theme.id === 'default' ? '#1D6A5E' : colors.primary);

  if (theme.id !== 'default') html.classList.add('festive-active');
  else html.classList.remove('festive-active');

  const splashLogoIcon = document.getElementById('splashLogoIcon');
  if (splashLogoIcon) splashLogoIcon.textContent = theme.icon;

  const splashGreeting = document.getElementById('splashGreeting');
  if (splashGreeting && theme.greeting) {
    splashGreeting.textContent = theme.greeting[currentLang] || theme.greeting.es;
  }

  const splashSubtitle = document.getElementById('splashSubtitle');
  if (splashSubtitle && theme.subtitle) {
    splashSubtitle.textContent = theme.subtitle[currentLang] || theme.subtitle.es;
  }

  const festiveBadge = document.getElementById('splashFestiveBadge');
  const festiveIcon = document.getElementById('splashFestiveIcon');
  const festiveLabel = document.getElementById('splashFestiveLabel');
  if (theme.id !== 'default' && festiveBadge) {
    festiveBadge.style.display = 'inline-flex';
    if (festiveIcon) festiveIcon.textContent = theme.icon;
    if (festiveLabel) festiveLabel.textContent = theme.banner?.[currentLang] || theme.banner?.es || theme.name;
  } else if (festiveBadge) {
    festiveBadge.style.display = 'none';
  }

  updateFestiveBanner(theme);
  generateConfetti(theme);
  /* v2 MapLibre: estilo propio, sin updateMapStyles de Google */
}
/* Fin de applyFestiveTheme */

/* Inicio de updateFestiveBanner */
export function updateFestiveBanner(theme) {
  const banner = document.getElementById('festiveBanner');
  const bannerIcon = document.getElementById('festiveBannerIcon');
  const bannerText = document.getElementById('festiveBannerText');
  if (!banner || !theme) return;
  if (theme.id !== 'default' && theme.banner) {
    if (bannerIcon) bannerIcon.textContent = theme.icon;
    if (bannerText) bannerText.textContent = theme.banner[currentLang] || theme.banner.es;
    setTimeout(() => banner.classList.add('show'), 3000);
  } else {
    banner.classList.remove('show');
  }
}
/* Fin de updateFestiveBanner */

/* Inicio de generateConfetti */
export function generateConfetti(theme) {
  const container = document.getElementById('festiveConfetti');
  if (!container) return;
  container.innerHTML = '';
  if (!theme || !theme.particleType) return;
  
  const esNieve = theme.particleType === 'snow'; 

  const particleCount = esNieve ? 70 : 50; // Cantidad de copos de nieve en pantalla
  
  for (let i = 0; i < particleCount; i++) {
    const piece = document.createElement('div');
    piece.className = 'festive-confetti-piece' + (esNieve ? ' is-snow' : '');
    if (!esNieve) { piece.style.background = [theme.colors?.primary, theme.colors?.accent, '#F5B027', '#E91E63'][i % 4]; piece.style.borderRadius = i % 3 ? '2px' : '50%'; }
    
    // Tamaño de copos de nieve variado (desde 3px hasta 9px)
    const size = 3 + Math.random() * 6; 
    piece.style.width = size + 'px';
    piece.style.height = size + 'px';
    
    // Posición horizontal aleatoria
    piece.style.left = Math.random() * 100 + '%';
    
    // Duración de la caída y el viento
    // La nieve cae lento (8 a 15 segundos)
    const fallDuration = 8 + Math.random() * 7;
    piece.style.animationDuration = `${fallDuration}s, ${3 + Math.random() * 3}s`; // fall, sway
    piece.style.animationDelay = `${Math.random() * fallDuration}s, 0s`;
    
    container.appendChild(piece);
  }
}
/* Fin de generateConfetti */

