# Push de favoritos + reseñas/calificaciones/actividad con Cloudflare — 2DTODAY

Worker de Alan (`cintia.weapon276.workers.dev`), ya configurado en su
cuenta de Cloudflare. Aquí va corregido: el error de sintaxis de la
línea 420 del `index.js` original (un `await` duplicado fuera de
`scheduled()`) impedía desplegarlo y por eso no llegaban los push.

Desde la v19 el mismo Worker también sirve las **reseñas públicas**,
las **calificaciones con estrellas** y el **feed de actividad**
(campanita). ⚠️ Esas funciones públicas reales **solo existen cuando
despliegues este Worker actualizado** (`npx wrangler deploy`): mientras
tanto, la app puede guardar reseñas/calificaciones en el dispositivo
(localStorage), pero nadie más las verá. No hace falta crear otro KV:
todo vive en el namespace `SUBSCRIPTIONS` ya enlazado, con prefijos
separados (`res:`, `cal:`, `act:`, `rl:`) que no chocan con los del
push (`sub:`, `evt:`, `idx:`).

## Cómo funciona

1. El usuario da corazón ❤️ a un evento en la app.
2. La app pide permiso de notificaciones, se suscribe con la clave
   VAPID pública del Worker y manda `POST /schedule` con la
   suscripción y el evento (id, nombre, fecha, hora, sede, URL).
3. El cron del Worker (cada minuto) manda push **1 día antes** y
   **1 hora antes** del evento, sin duplicar avisos. Si alguien da
   corazón cuando un aviso ya se mandó, se le manda solo a él.
4. Al quitar el corazón, la app manda `POST /unsubscribe` con el
   `eventId` y ese dispositivo ya no recibe avisos de ese evento.
5. Suscripciones vencidas (404/410) se limpian solas de KV.

La URL del Worker se cambia en un solo lugar del frontend:
`CLOUDFLARE_PUSH_URL` en `js/push-client.js`.

## Desplegar (con tu cuenta ya configurada)

```bash
cd cloudflare
npm install
npx wrangler login
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler deploy
```

- `VAPID_PRIVATE_KEY` es la clave privada pareja de la pública que ya
  va en `wrangler.json`. **Nunca** la pegues en el código ni en el
  frontend: solo como secreto con el comando de arriba. Si la
  perdiste, genera un par nuevo (`npx web-push generate-vapid-keys`),
  pon la pública nueva en `wrangler.json` y la privada como secreto;
  los dispositivos se re-suscriben solos al dar corazón otra vez.
- El KV ya está creado y enlazado como `SUBSCRIPTIONS` en
  `wrangler.json` (mismo namespace que ya tenías).
- Opcional: `npx wrangler secret put ADMIN_TOKEN` solo si vas a usar
  `POST /admin/rebuild-index` (migración de índices, una vez).
- Comprobar: abre `https://cintia.weapon276.workers.dev/health`
  (debe responder `{"ok":true,...}`) y
  `https://cintia.weapon276.workers.dev/vapid-public-key`.

## Seguridad

- CORS solo para `www.2dtoday.com.mx`, `2dtoday.com.mx`,
  `weapon276.github.io` y localhost (Laragon). Otros orígenes: 403.
- Payload validado: suscripción con endpoint https y claves,
  id de evento seguro, textos recortados, URL del evento solo de
  orígenes permitidos, cuerpo máximo 20 KB.
- `POST /test` manda la prueba solo a tu dispositivo, ya no a todos.
- Sin claves privadas en el repositorio ni en el frontend.
- Reseñas/actividad: nombre opcional (máx. 40, sin nombre sale
  «Anónimo»), texto limpio sin HTML (máx. 1000), estrellas enteras
  1–5, fotos solo como URLs http/https (máx. 5, sin credenciales
  incrustadas), `itemId` con patrón seguro, cuerpos pequeños
  (2–8 KB) y límite básico por IP: 10 reseñas/min, 30
  calificaciones/min y 30 actividades/min (la IP se guarda hasheada,
  nunca en claro, y expira sola). No se guarda ningún dato sensible:
  ni correos, ni teléfonos, ni ubicación.
- El frontend debe pintar nombre/texto/itemNombre con `textContent`,
  nunca con `innerHTML`, aunque el Worker ya los limpia.

## Endpoints

| Ruta | Uso |
|---|---|
| `GET /health` | Comprobar que el Worker vive |
| `GET /vapid-public-key` | Clave VAPID pública para suscribirse |
| `POST /schedule` | Corazón: `{subscription, event}` programa avisos |
| `POST /subscribe` | Compatibilidad: suscripción sola o con evento |
| `POST /unsubscribe` | Quitar corazón `{endpoint, eventId}` o baja total |
| `POST /test` | Push de prueba solo a este dispositivo |
| `POST /admin/rebuild-index` | Migración de índices, con `ADMIN_TOKEN` |
| `GET /resenas?itemId=` | Reseñas del item: `{resenas:[{id,itemId,nombre,estrellas,texto,fotos,fecha}]}` (máx. 100, recientes primero) |
| `POST /resenas` | `{itemId, nombre?, estrellas, texto?, fotos?, itemNombre?, tipo?}` → `201 {resena}` y registra actividad `reseno` |
| `GET /calificaciones?itemId=` | `{promedio, total, suma}` del item |
| `POST /calificaciones` | Solo Gastronomía: `{itemId, estrellas, nombre?, itemNombre?, tipo:'gastronomia'}` → agregado actualizado y actividad `calificó` |
| `GET /actividad` | `{actividad:[{id,nombre,accion,itemId,itemNombre,tipo,fecha}]}` (máx. 50, recientes primero) |
| `POST /actividad` | `{nombre?, accion, itemId, itemNombre?, tipo?}` con `accion` en `va-a-asistir`, `asistio`, `reseno` → `201 {actividad}` |

### Notas de reseñas, calificaciones de Gastronomía y actividad

- **Fotos solo por URL, sin almacenamiento:** el Worker no sube ni
  guarda archivos (no hay R2 ni storage configurado); solo guarda la
  URL http/https que mande el frontend. Si algún día quieres subir
  fotos de verdad, hará falta un bucket (p. ej. Cloudflare R2) y
  moderación.
- **Promedio general:** sale del agregado de `/calificaciones`
  (`suma/total`), así que las estrellas de Gastronomía/lugares/eventos
  influyen en el promedio en cuanto se califica. Una reseña con
  estrellas **no** suma sola al promedio: el frontend debe mandar
  también su `POST /calificaciones` (o solo calificar sin reseña).
- **Sin cuentas:** cualquiera desde la app puede reseñar/calificar con
  el nombre que escriba; no hay login ni verificación de asistencia en
  el servidor (eso lo decide el frontend: GPS en el lugar o modal de
  Perfect Day). El límite por IP frena spam básico, no abuso serio.
- **KV es eventualmente consistente:** dos reseñas simultáneas al mismo
  item podrían pisarse (la última escritura gana) y una reseña recién
  guardada puede tardar segundos en verse desde otra región. Para el
  volumen actual es suficiente; si crece, el paso siguiente sería D1.
- Los endpoints nuevos **no necesitan** `VAPID_PRIVATE_KEY`: funcionan
  aunque el secreto de push aún no esté puesto. El push sí lo exige.
- Comprobar tras desplegar:
  `https://cintia.weapon276.workers.dev/actividad` desde la app (con
  origen permitido) debe responder `{"actividad":[...]}`.
