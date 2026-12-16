// POST /api/auth/logout — idempotente, borra la sesión en KV y la cookie.
import { handler, guardPost, json, cerrarSesion } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res)) return;
  await cerrarSesion(req, res);
  return json(res, 200, { ok: true });
});
