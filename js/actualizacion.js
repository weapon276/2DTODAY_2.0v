/* actualizacion.js — 2DTODAY v28
   Detecta una versión nueva del Service Worker y avisa con modal.
   Actualizar ahora activa el worker en espera, limpia cachés viejos
   y recarga una sola vez; Ahora no deja seguir usando la app. */
const CLAVE_RECARGA = '2dtoday_actualizacion_recargada_v28';
let registroActualizacion = null;
let modalMostrado = false;
let recargaPedida = false;

/* Inicio de crearModalActualizacion */
function crearModalActualizacion() {
  if (document.getElementById('actualizacionModal')) return;
  const estilo = document.createElement('style');
  estilo.id = 'actualizacionEstilos';
  estilo.textContent = `
    .actualizacion-fondo{position:fixed;inset:0;z-index:6000;display:grid;place-items:center;padding:18px;background:rgba(9,9,11,.48);backdrop-filter:blur(5px)}
    .actualizacion-fondo[hidden]{display:none!important}
    .actualizacion-card{width:min(420px,100%);background:var(--surface,#fff);color:var(--text,#18181B);border:1px solid var(--outline,#E4E4E7);border-radius:28px;padding:26px;box-shadow:0 24px 60px rgba(0,0,0,.28);text-align:center;font-family:inherit}
    .actualizacion-icono{width:62px;height:62px;margin:0 auto 14px;border-radius:999px;display:grid;place-items:center;background:var(--festive-primary,var(--primary,#1D6A5E));color:#fff;font-size:32px}
    .actualizacion-card h2{margin:0 0 8px;font-size:23px;line-height:1.2}
    .actualizacion-card p{margin:0;color:var(--text-2,#52525B);line-height:1.55;font-weight:600}
    .actualizacion-acciones{display:grid;gap:10px;margin-top:22px}
    .actualizacion-acciones button{min-height:50px;border-radius:999px;border:1.5px solid var(--outline-strong,#D4D4D8);background:var(--surface,#fff);color:var(--text,#18181B);font:inherit;font-weight:900;cursor:pointer}
    .actualizacion-acciones .actualizar-ahora{border-color:transparent;background:var(--festive-accent,var(--tertiary,#E91E63));color:#fff}
    .actualizacion-acciones button:focus-visible{outline:3px solid var(--accent,#2979FF);outline-offset:2px}`;
  document.head.appendChild(estilo);
  const fondo = document.createElement('div');
  fondo.id = 'actualizacionModal';
  fondo.className = 'actualizacion-fondo';
  fondo.hidden = true;
  fondo.innerHTML = `<section class="actualizacion-card" role="dialog" aria-modal="true" aria-labelledby="actualizacionTitulo">
    <div class="actualizacion-icono" aria-hidden="true"><span class="ms fill">system_update</span></div>
    <h2 id="actualizacionTitulo">Hay una nueva versión de 2DTODAY</h2>
    <p>Actualiza para ver las mejoras más recientes. Tus favoritos y planes guardados se quedan en tu dispositivo.</p>
    <div class="actualizacion-acciones">
      <button type="button" class="actualizar-ahora" id="actualizarAhoraBtn">Actualizar ahora</button>
      <button type="button" id="actualizarDespuesBtn">Ahora no</button>
    </div></section>`;
  document.body.appendChild(fondo);
  document.getElementById('actualizarAhoraBtn')?.addEventListener('click', aplicarActualizacion);
  document.getElementById('actualizarDespuesBtn')?.addEventListener('click', () => { fondo.hidden = true; });
}
/* Fin de crearModalActualizacion */

/* Inicio de mostrarModalActualizacion */
export function mostrarModalActualizacion() {
  crearModalActualizacion();
  const modal = document.getElementById('actualizacionModal');
  if (!modal || modalMostrado) return;
  modalMostrado = true;
  modal.hidden = false;
  document.getElementById('actualizarAhoraBtn')?.focus({ preventScroll: true });
}
/* Fin de mostrarModalActualizacion */

/* Inicio de aplicarActualizacion */
async function aplicarActualizacion() {
  const boton = document.getElementById('actualizarAhoraBtn');
  if (boton) { boton.disabled = true; boton.textContent = 'Actualizando…'; }
  try { sessionStorage.setItem(CLAVE_RECARGA, '1'); } catch (e) {}
  recargaPedida = true;
  try {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter((n) => n.startsWith('2dtoday-')).map((n) => caches.delete(n)));
  } catch (e) {}
  const esperando = registroActualizacion?.waiting;
  if (esperando) {
    esperando.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => { if (recargaPedida) location.reload(); }, 2500);
  } else {
    location.reload();
  }
}
/* Fin de aplicarActualizacion */

/* Inicio de vigilarRegistroActualizacion */
function vigilarRegistroActualizacion(registro) {
  registroActualizacion = registro;
  if (registro.waiting && navigator.serviceWorker.controller) mostrarModalActualizacion();
  registro.addEventListener('updatefound', () => {
    const nuevo = registro.installing;
    if (!nuevo) return;
    nuevo.addEventListener('statechange', () => {
      if (nuevo.state === 'installed' && navigator.serviceWorker.controller) {
        mostrarModalActualizacion();
      }
    });
  });
}
/* Fin de vigilarRegistroActualizacion */

/* Inicio de revisarActualizacion */
export async function revisarActualizacion() {
  if (!registroActualizacion) return;
  try { await registroActualizacion.update(); } catch (e) {}
  if (registroActualizacion.waiting && navigator.serviceWorker.controller) {
    mostrarModalActualizacion();
  }
}
/* Fin de revisarActualizacion */

/* Inicio de iniciarActualizacionApp */
export async function iniciarActualizacionApp(urlSw) {
  if (!('serviceWorker' in navigator)) return null;
  crearModalActualizacion();
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!recargaPedida) return;
    try {
      if (sessionStorage.getItem(CLAVE_RECARGA) !== '1') return;
      sessionStorage.removeItem(CLAVE_RECARGA);
    } catch (e) {}
    recargaPedida = false;
    location.reload();
  });
  try {
    const registro = await navigator.serviceWorker.register(urlSw);
    vigilarRegistroActualizacion(registro);
    await revisarActualizacion();
    setInterval(revisarActualizacion, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) revisarActualizacion();
    });
    window.addEventListener('focus', revisarActualizacion);
    return registro;
  } catch (e) {
    return null;
  }
}
/* Fin de iniciarActualizacionApp */
