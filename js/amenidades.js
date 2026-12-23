/* amenidades.js — 2DTODAY v26 (v25 + icono kiosko SVG propio)
   Amenidades de lugares (parques, unidades deportivas y cualquier
   lugar): pista para correr, juegos para niños, asadores, banquitas,
   área para perros, kioskos y canchas, más cuota de recuperación
   opcional. Cada amenidad es true (verificado con fuente), false
   (verificado que NO tiene) o null (sin publicar: la fuente no lo
   dice y NO se afirma que no tenga). En lugares.json va en español
   `amenidades` y espejo en inglés `amenities`, como audiencia/
   audience. Este módulo es la única definición: lo usan la app, el
   asistente, Perfect Day y la ficha Más Detalles (detalle.js). */

/* Inicio de icono de kiosko SVG (v26) */
/* Techo + friso + columnas + base, dibujado en SVG inline como el
   boliche (v22): la ligadura de fuente anterior no renderizaba en el
   navegador de Alan y se veía el texto del nombre del icono en el
   chip. currentColor hereda el color del chip/filtro. */
export const ICONO_KIOSKO_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="2.6" r="1.3"/><path d="M12 4.2 21.4 9.2H2.6Z"/><rect x="4" y="10.2" width="16" height="1.7"/><rect x="5.2" y="12.8" width="1.7" height="5.6"/><rect x="9.2" y="12.8" width="1.7" height="5.6"/><rect x="13.1" y="12.8" width="1.7" height="5.6"/><rect x="17.1" y="12.8" width="1.7" height="5.6"/><rect x="3.4" y="19.2" width="17.2" height="1.8"/><rect x="5" y="21.4" width="14" height="1.2"/></svg>`;
/* Fin de icono de kiosko SVG (v26) */

/* Inicio de definición de amenidades (v25) */
export const AMENIDADES = [
  { clave: "pista_correr", etiqueta: "Pista para correr", icono: "directions_run",
    alias: ["pista para correr", "pista de correr", "correr", "trotar", "trotapista", "running"] },
  { clave: "juegos_ninos", etiqueta: "Juegos para niños", icono: "child_care",
    alias: ["juegos para ninos", "juegos infantiles", "juegos", "resbaladilla", "columpios"] },
  { clave: "asadores", etiqueta: "Asadores", icono: "outdoor_grill",
    alias: ["asadores", "asador", "asar", "carne asada", "bbq", "parrilla"] },
  { clave: "banquitas", etiqueta: "Banquitas para sentarse", icono: "chair",
    alias: ["banquitas", "bancas", "banca", "sentarse"] },
  { clave: "area_perros", etiqueta: "Área para perros", icono: "pets",
    alias: ["area para perros", "juego para perros", "perros", "perro", "mascotas", "canino"] },
  { clave: "kioskos", etiqueta: "Kioskos", icono: "", iconoSvg: ICONO_KIOSKO_SVG,
    alias: ["kioskos", "kiosko", "kiosco", "kioscos"] },
  { clave: "canchas", etiqueta: "Canchas", icono: "sports_soccer",
    alias: ["canchas", "cancha", "futbol", "basquetbol", "basket", "voleibol", "tenis"] },
];
export const CLAVES_AMENIDADES = AMENIDADES.map((a) => a.clave);
/* Fin de definición de amenidades (v25) */

/* Inicio de iconoAmenidadHTML (v26) */
/* Único render del icono de una amenidad: SVG propio si lo trae
   (Kioskos), si no la ligadura Material Symbols. Así ningún nombre de
   icono puede verse como texto en chip, filtro o ficha. */
export function iconoAmenidadHTML(amenidad, clase = "ms") {
  if (amenidad?.iconoSvg)
    return `<span class="${clase} icono-svg" aria-hidden="true">${amenidad.iconoSvg}</span>`;
  return `<span class="${clase}" aria-hidden="true">${amenidad?.icono || "check"}</span>`;
}
/* Fin de iconoAmenidadHTML (v26) */

/* Inicio de amenidadesVacias */
export function amenidadesVacias() {
  const base = {};
  for (const clave of CLAVES_AMENIDADES) base[clave] = null;
  base.cuota_recuperacion = { cobra: null, monto: "", nota: "" };
  return base;
}
/* Fin de amenidadesVacias */

/* Inicio de amenidadesDe */
/* Lee amenidades/amenities de un lugar y devuelve siempre la forma
   completa; lo que falte queda null (sin publicar), nunca false. */
export function amenidadesDe(item) {
  const crudo = (item && (item.amenidades || item.amenities)) || {};
  const salida = amenidadesVacias();
  for (const clave of CLAVES_AMENIDADES) {
    if (crudo[clave] === true || crudo[clave] === false) salida[clave] = crudo[clave];
  }
  const cuota = crudo.cuota_recuperacion || crudo.recovery_fee || {};
  if (cuota && typeof cuota === "object") {
    salida.cuota_recuperacion = {
      cobra: cuota.cobra === true ? true : cuota.cobra === false ? false : null,
      monto: String(cuota.monto ?? cuota.amount ?? ""),
      nota: String(cuota.nota ?? cuota.note ?? ""),
    };
  }
  return salida;
}
/* Fin de amenidadesDe */

/* Inicio de tieneAmenidad */
export function tieneAmenidad(item, clave) {
  if (clave === "cuota") return amenidadesDe(item).cuota_recuperacion.cobra === true;
  return amenidadesDe(item)[clave] === true;
}
/* Fin de tieneAmenidad */

/* Inicio de amenidadesVerificadas */
/* Solo las que están en true: las únicas que se pueden afirmar. */
export function amenidadesVerificadas(item) {
  const datos = amenidadesDe(item);
  return AMENIDADES.filter((a) => datos[a.clave] === true);
}
/* Fin de amenidadesVerificadas */

/* Inicio de textoAmenidades */
/* Texto buscable: etiquetas de amenidades verificadas + cuota si cobra.
   Lo sin publicar no entra, para que el buscador no prometa de más. */
export function textoAmenidades(item) {
  const partes = amenidadesVerificadas(item).map((a) => a.etiqueta);
  const cuota = amenidadesDe(item).cuota_recuperacion;
  if (cuota.cobra === true) partes.push("cuota de recuperación", cuota.monto, cuota.nota);
  return partes.filter(Boolean).join(" ");
}
/* Fin de textoAmenidades */

/* Inicio de detectarAmenidadesTexto */
/* Para buscador/asistente: qué amenidades pide un texto libre.
   Devuelve claves; "cuota" si preguntan por cuota de recuperación. */
export function detectarAmenidadesTexto(textoNormalizado) {
  const q = ` ${String(textoNormalizado || "")} `;
  const claves = [];
  for (const a of AMENIDADES) {
    if (a.alias.some((alias) => q.includes(alias))) claves.push(a.clave);
  }
  if (/cuota|recuperacion|cobran|cuesta entrar/.test(q)) claves.push("cuota");
  return claves;
}
/* Fin de detectarAmenidadesTexto */

/* Inicio de htmlAmenidades */
/* Chips "Qué tiene": activo verde si verificado, tenue "sin publicar"
   si null. Nunca se muestra un false como si faltara sin fuente:
   false verificado se muestra como "No tiene" explícito. */
export function htmlAmenidades(item, esc, claseIcono = "ms") {
  const datos = amenidadesDe(item);
  const hayAlgo = AMENIDADES.some((a) => datos[a.clave] !== null) ||
    datos.cuota_recuperacion.cobra !== null;
  if (!hayAlgo && !(item?._esLugar || item?.amenidades || item?.amenities)) return "";
  const chips = AMENIDADES.map((a) => {
    const valor = datos[a.clave];
    const estado = valor === true ? "tiene" : valor === false ? "no-tiene" : "sin-publicar";
    const sufijo = valor === true ? "" : valor === false ? " · no tiene" : " · sin publicar";
    return `<span class="amenidad-chip ${estado}" title="${esc(a.etiqueta + sufijo)}">` +
      `${iconoAmenidadHTML(a, claseIcono)}${esc(a.etiqueta)}` +
      (valor === true ? "" : `<small>${esc(sufijo.replace(" · ", ""))}</small>`) + `</span>`;
  }).join("");
  const cuota = datos.cuota_recuperacion;
  let cuotaHtml = "";
  if (cuota.cobra === true) {
    const detalle = [cuota.monto, cuota.nota].filter(Boolean).join(" · ");
    cuotaHtml = `<p class="amenidad-cuota"><span class="${claseIcono}" aria-hidden="true">payments</span>` +
      `Cuota de recuperación${detalle ? `: <b>${esc(detalle)}</b>` : ""}</p>`;
  } else if (cuota.cobra === false) {
    cuotaHtml = `<p class="amenidad-cuota"><span class="${claseIcono}" aria-hidden="true">payments</span>Sin cuota de recuperación</p>`;
  }
  return `<div class="amenidades"><div class="amenidades-chips">${chips}</div>${cuotaHtml}</div>`;
}
/* Fin de htmlAmenidades */
