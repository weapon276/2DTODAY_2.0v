// GET /api/planes/listar — planes Perfect Day del usuario en sesión.
import { handler, guardGet, requireKV, json, requireUser, kvKey, kvGetJSON } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardGet(req, res) || !requireKV(res)) return;
  const user = await requireUser(req, res); if (!user) return;
  const lista = await kvGetJSON(kvKey("planes", user.id));
  return json(res, 200, { ok: true, planes: Array.isArray(lista) ? lista : [] });
});
