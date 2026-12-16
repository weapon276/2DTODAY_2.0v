# Push de favoritos con Cloudflare — 2DTODAY

Worker de Alan (`cintia.weapon276.workers.dev`), ya configurado en su
cuenta de Cloudflare. Aquí va corregido: el error de sintaxis de la
línea 420 del `index.js` original (un `await` duplicado fuera de
`scheduled()`) impedía desplegarlo y por eso no llegaban los push.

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
