// GET /api/auth/yo — { autenticado, usuario? }. Sin KV: 503 honesto
// (el frontend lo interpreta como "modo local", no como sesión cerrada).
import { handler, guardGet, requireKV, json, usuarioDeSesion, publicUser } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardGet(req, res) || !requireKV(res)) return;
  const user = await usuarioDeSesion(req);
  return json(res, 200, user
    ? { ok: true, autenticado: true, usuario: publicUser(user) }
    : { ok: true, autenticado: false });
});
