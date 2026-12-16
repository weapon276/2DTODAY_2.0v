/* push-client.js — 2DTODAY
   Notificaciones push con el Worker de Cloudflare de Alan
   (cloudflare/ en este proyecto, desplegado en workers.dev).
   Flujo: corazón en un evento -> permiso -> suscripción con la VAPID
   pública del Worker -> POST /schedule con el evento favorito.
   Quitar el corazón -> POST /unsubscribe de ese evento.
   La clave VAPID privada nunca está en el frontend: vive como
   secreto en Cloudflare. Si el Worker no responde, el favorito
   igual queda guardado en el dispositivo. */

/* Inicio de configuración del Worker de Cloudflare */
/* Único lugar donde se cambia la URL del Worker de push. */
export const CLOUDFLARE_PUSH_URL = "https://cintia.weapon276.workers.dev";
/* Fin de configuración del Worker de Cloudflare */

/* Inicio de urlServiceWorker */
function urlServiceWorker() {
  return new URL("../sw.js", import.meta.url);
}
/* Fin de urlServiceWorker */

/* Inicio de registrarServiceWorker */
async function registrarServiceWorker() {
  const url = urlServiceWorker();
  const alcance = new URL("../", import.meta.url).pathname;
  return navigator.serviceWorker.register(url, { scope: alcance });
}
/* Fin de registrarServiceWorker */

/* Inicio de vapidPublicKey */
export async function vapidPublicKey() {
  try {
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/vapid-public-key`, { method: "GET" });
    if (!r.ok) return null;
    const d = await r.json();
    return d.vapidPublicKey || d.publicKey || null;
  } catch {
    return null;
  }
}
/* Fin de vapidPublicKey */

/* Inicio de urlBase64ToUint8Array */
function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
/* Fin de urlBase64ToUint8Array */

/* Inicio de estadoPush */
export async function estadoPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "no-soportado";
  const reg = await navigator.serviceWorker.getRegistration(new URL("../", import.meta.url).pathname);
  if (!reg) return "sin-registro";
  const sub = await reg.pushManager.getSubscription();
  return sub ? "activo" : Notification.permission;
}
/* Fin de estadoPush */

/* Inicio de obtenerSuscripcionPush */
async function obtenerSuscripcionPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { ok: false, error: "Tu navegador no soporta notificaciones push." };
  }
  if (Notification.permission === "denied") {
    return { ok: false, error: "Las notificaciones están bloqueadas. Actívalas en los ajustes del navegador o de la app, en Permisos > Notificaciones." };
  }
  const reg = await registrarServiceWorker();
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return { ok: false, error: "Permiso no concedido." };
  const vapid = await vapidPublicKey();
  if (!vapid) return { ok: false, error: "No pudimos conectar con el servicio de avisos." };
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid),
    });
  }
  return { ok: true, subscription: sub };
}
/* Fin de obtenerSuscripcionPush */

/* Inicio de normalizarEventoPush */
function normalizarEventoPush(evento) {
  if (!evento) return null;
  if (typeof evento === "string" || typeof evento === "number") {
    return { id: String(evento), title: "Evento", dateISO: "", url: "" };
  }
  const fecha = evento.dateISO ||
    (evento.start_date ? `${evento.start_date}T${evento.start_time || "12:00"}:00-06:00` : "");
  return {
    id: String(evento.id ?? evento.slug ?? evento.name ?? evento.title ?? ""),
    title: evento.title || evento.name || "Evento",
    dateISO: fecha,
    start_date: evento.start_date || "",
    start_time: evento.start_time || "",
    venue: evento.venue || evento.venue_name || "",
    venue_city: evento.venue_city || "",
    url: evento.url || "",
  };
}
/* Fin de normalizarEventoPush */

/* Inicio de activarAvisos */
export async function activarAvisos(evento) {
  const datos = normalizarEventoPush(evento);
  if (!datos || !datos.id) return { ok: false, error: "Evento no válido." };
  const base = await obtenerSuscripcionPush();
  if (!base.ok) return base;
  try {
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: base.subscription.toJSON(), event: datos }),
    });
    if (!r.ok) return { ok: false, error: "No pudimos programar el aviso." };
    const respuesta = await r.json().catch(() => ({}));
    return { ok: true, ...respuesta };
  } catch {
    return { ok: false, error: "No pudimos conectar con el servicio de avisos." };
  }
}
/* Fin de activarAvisos */

/* Inicio de quitarAvisos */
export async function quitarAvisos(eventId) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return { ok: true };
  try {
    const reg = await navigator.serviceWorker.getRegistration(new URL("../", import.meta.url).pathname);
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return { ok: true };
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/unsubscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint, eventId: String(eventId) }),
    });
    return { ok: r.ok };
  } catch {
    return { ok: false };
  }
}
/* Fin de quitarAvisos */

/* Inicio de desactivarAvisos */
export async function desactivarAvisos() {
  if (!("serviceWorker" in navigator)) return { ok: true };
  const reg = await navigator.serviceWorker.getRegistration(new URL("../", import.meta.url).pathname);
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    try {
      await fetch(`${CLOUDFLARE_PUSH_URL}/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
    } catch { /* la baja local se hace igual */ }
    await sub.unsubscribe();
  }
  return { ok: true };
}
/* Fin de desactivarAvisos */

/* Inicio de enviarPrueba */
export async function enviarPrueba() {
  const base = await obtenerSuscripcionPush();
  if (!base.ok) return false;
  try {
    const r = await fetch(`${CLOUDFLARE_PUSH_URL}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: base.subscription.toJSON() }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
/* Fin de enviarPrueba */
