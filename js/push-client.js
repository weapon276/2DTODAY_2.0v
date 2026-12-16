/* push-client.js — 2DTODAY v2.0
   Push SIN Cloudflare: Vercel Functions (/api/push/*) + Service Worker.
   La clave VAPID pública se pide al servidor (/api/push/subscribe con GET
   devuelve solo la pública); nunca hay claves en el frontend.
   Si el permiso está denegado, se explica cómo reactivarlo, no se insiste. */
const WORKER_URL = "sw.js"; /* relativo: Laragon subcarpeta y Vercel raíz */

/* Inicio de vapidPublicKey */
export async function vapidPublicKey() {
  let r;
  try { r = await fetch(new URL("../api/push/subscribe", import.meta.url), { method: "GET" }); } catch { return null; }
  if (!r.ok) return null;
  const d = await r.json();
  return d.vapidPublicKey || null;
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
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return "sin-registro";
  const sub = await reg.pushManager.getSubscription();
  return sub ? "activo" : Notification.permission;
}
/* Fin de estadoPush */

/* Inicio de activarAvisos */
export async function activarAvisos(eventId = null) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { ok: false, error: "Tu navegador no soporta notificaciones push." };
  }
  if (Notification.permission === "denied") {
    return { ok: false, error: "Las notificaciones están bloqueadas. Actívalas en los ajustes del navegador o de la app, en Permisos > Notificaciones." };
  }
  const reg = await navigator.serviceWorker.register(WORKER_URL);
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return { ok: false, error: "Permiso no concedido." };
  const vapid = await vapidPublicKey();
  if (!vapid) return { ok: false, error: "Push no disponible aquí (Laragon/local sin VAPID). En Vercel configura VAPID_PUBLIC_KEY. Tu favorito sí se guardó." };
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapid),
  });
  const r = await fetch(new URL("../api/push/subscribe", import.meta.url), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), eventId }),
  });
  if (!r.ok) return { ok: false, error: "No se pudo guardar la suscripción en el servidor." };
  return { ok: true };
}
/* Fin de activarAvisos */

/* Inicio de desactivarAvisos */
export async function desactivarAvisos() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return { ok: true };
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await fetch(new URL("../api/push/unsubscribe", import.meta.url), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    await sub.unsubscribe();
  }
  return { ok: true };
}
/* Fin de desactivarAvisos */

/* Inicio de enviarPrueba */
export async function enviarPrueba() {
  const r = await fetch(new URL("../api/push/send", import.meta.url), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "2DTODAY — Prueba", body: "Si ves esto, el push funciona.", url: "./" }),
  });
  return r.ok;
}
/* Fin de enviarPrueba */
