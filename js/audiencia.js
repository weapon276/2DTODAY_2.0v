/* audiencia.js — iconos profesionales de audiencia/accesibilidad del original,
   reutilizando su lógica sobre audience/accessibility del JSON v2. */
export const AGE_CATEGORIES = {
  adults: { 
    key: 'adults', 
    label: 'Adultos', 
    color: '#1D6A5E', 
    bg: '#E6F2F0',
    icon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`
  },
  teens: { 
    key: 'teens', 
    label: 'Adolescentes', 
    color: '#8B5CF6', 
    bg: '#EDE9FE',
    icon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C10.34 2 9 3.34 9 5V6H6V12C6 12.55 6.45 13 7 13C7.55 13 8 12.55 8 12V7H9V9C9 10.1 9.9 11 11 11H13C14.1 11 15 10.1 15 9V7H16V12C16 12.55 16.45 13 17 13C17.55 13 18 12.55 18 12V6H15V5C15 3.34 13.66 2 12 2ZM7 14C5.9 14 5 14.9 5 16V22H9V16C9 14.9 8.1 14 7 14ZM17 14C15.9 14 15 14.9 15 16V22H19V16C19 14.9 18.1 14 17 14ZM12 13C10.9 13 10 13.9 10 15V22H14V15C14 13.9 13.1 13 12 13Z"/></svg>`
  },
  kids: { 
    key: 'kids', 
    label: 'Niños', 
    color: '#F5B027', 
    bg: '#FEF8E7',
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="448" height="512">
  <path d="M224 144c39.75 0 72-32.25 72-72S263.8-.0004 224-.0004S151.1 32.25 151.1 72S184.3 144 224 144zM415.1 110.8c-13.89-17.14-39.06-19.8-56.25-5.906L307.6 146.4c-47.16 38.19-120.1 38.19-167.3 0L89.17 104.9C72.02 91 46.8 93.67 32.92 110.8C19.02 128 21.66 153.2 38.83 167.1l51.19 41.47c11.73 9.496 24.63 17.16 37.98 23.92L127.1 480c0 17.62 14.38 32 32 32h15.1c17.62 0 32-14.38 32-32v-112h32V480c0 17.62 14.38 32 32 32h15.1c17.62 0 32-14.38 32-32l-.0001-247.5c13.35-6.756 26.25-14.42 37.97-23.91l51.2-41.47C426.3 153.2 428.1 128 415.1 110.8z"/>
</svg>`
  },
  bebes: { 
    key: 'bebes', 
    label: 'Bebés', 
    color: '#2979FF', 
    bg: '#E3F2FD',
    icon: `<svg id="Icons_BabyCrawling" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">
  <circle cx="75.5" cy="34.5" r="12.5"/>
  <path d=" M 18 59 C 18 60.6 18.6 62 19.6 63.1 C 17.2 61.9 16 59.8 16 56 C 16 48.6 22.8 47.6 32 47 L 32 60.8 L 30 57 C 28.7 54.4 26.8 53 24 53 C 20.7 53 18 55.7 18 59 Z M 9 71 C 9 73.2 10.8 75 13 75 L 33 75 C 34.5 75 36 74.1 36.6 72.7 C 37.3 71.3 36.9 69.7 36.1 68.5 L 34.7 66 L 33.9 64.5 L 58.2 57.8 L 59.1 62.7 C 59.2 63.5 59.6 64.3 60.2 64.8 L 69.2 73.8 C 70 74.6 71 75 72 75 C 73 75 74 74.6 74.8 73.8 C 76.4 72.2 76.4 69.7 74.8 68.1 L 66.7 60 L 63.9 44.2 C 63.6 42.3 61.9 40.9 60 40.9 L 32 42.9 C 24.2 43.4 12 44.2 12 55.9 C 12 62.2 14.8 65.3 18.7 66.9 L 13 66.9 C 10.8 67 9 68.8 9 71 Z"/>
</svg>`
  }
};

export const ACCESSIBILITY_CATEGORIES = {
  wheelchair: { key: 'wheelchair', label: 'Silla de ruedas', icon: 'accessible',  color: '#4F46E5', bg: '#EEF2FF' },
  pet:        { key: 'pet',        label: 'Pet Friendly',    icon: 'pets',        color: '#10B981', bg: '#D1FAE5' },
  smokeFree:  { key: 'smokeFree',  label: 'Libre de humo',   icon: 'smoke_free',  color: '#F59E0B', bg: '#FEF3C7' }
};

/* Inicio de detectEventAudiences */
export function detectEventAudiences(event) {
  if (event.audience && typeof event.audience === 'object') {
    return {
      adults: !!event.audience.adults,
      teens: !!event.audience.teens,
      kids: !!event.audience.kids,
      bebes: !!event.audience.bebes
    };
  }

  if (event.type === 'place' || event._isPlace) {
    const types = event.types || [];
    const cat = event.category || '';
    if (cat === 'museum' || types.includes('museum')) {
       return { adults: true, teens: false, kids: true, bebes: false };
    }
    if (cat === 'zoo' || cat === 'park' || cat === 'aquarium') {
       return { adults: true, teens: true, kids: true, bebes: true };
    }
    return { adults: true, teens: false, kids: false, bebes: false };
  }

  const text = ((event.title || event.name || '') + ' ' + (event.description || event.summary || '') + ' ' + (event.venue || event.venue_name || '')).toLowerCase();
  const audiences = { adults: false, teens: false, kids: false, bebes: false };
  
  if (/\b(bebé|bebe|baby|babies|maternal|estimulación temprana|lactante|0 años|1 año|2 años|hasta 3 años|stroller|carriola)\b/i.test(text)) audiences.bebes = true;
  if (/\b(niño|niña|kids|child|infantil|cuentacuentos|taller infantil|manualidades|danza infantil|teatro infantil)\b/i.test(text)) audiences.kids = true;
  if (/\b(adolescente|teen|joven|youth|gaming|videojuego|esports|concierto|rock|pop|festival juvenil|13\+|14\+|15\+|tech|developer|escuela|estudiante)\b/i.test(text)) audiences.teens = true;
  
  if (/\b(adulto|adultos|adult|mayores de edad|18\+|21\+|mujer|mujeres|women|hombre|hombres|men)\b/i.test(text)) audiences.adults = true;
  
  if (!audiences.bebes && !audiences.kids && !audiences.teens) {
    audiences.adults = true;
  }
  
  return audiences;
}
/* Fin de detectEventAudiences */

/* Inicio de detectEventAccessibility */
export function detectEventAccessibility(event) {
  if (event.accessibility && typeof event.accessibility === 'object') {
    return {
      wheelchair: !!event.accessibility.wheelchair,
      pet: !!event.accessibility.pet,
      smokeFree: !!event.accessibility.smokeFree
    };
  }

  return {
    wheelchair: !!event.wheelchairAccessible,
    pet: !!event.petFriendly,
    smokeFree: !!event.smokeFree
  };
}
/* Fin de detectEventAccessibility */
/* Inicio de buildIconRow */
export function buildIconRow(audiences, accessibility) {
  const audienceIcons = Object.entries(AGE_CATEGORIES).map(([key, cat]) => {
    const isActive = audiences[key];
    return `<span class="icon-chip ${isActive ? 'active' : 'inactive'}" style="--chip-color:${cat.color};" title="${cat.label}${isActive ? '' : ' (no disponible)'}">
      ${cat.icon}
    </span>`;
  }).join('');
  
  const accessIcons = Object.entries(ACCESSIBILITY_CATEGORIES).map(([key, cat]) => {
    const isActive = accessibility[key];
    return `<span class="icon-chip ${isActive ? 'active' : 'inactive'}" style="--chip-color:${cat.color};" title="${cat.label}${isActive ? '' : ' (no disponible)'}">
      <span class="ms">${cat.icon}</span>
    </span>`;
  }).join('');
  
  return `<div class="icon-row">${audienceIcons}<span class="icon-divider"></span>${accessIcons}</div>`;
}
/* Fin de buildIconRow */

