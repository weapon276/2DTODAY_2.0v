// GET /api/grupos/ver?codigo=HKQR5Z — vista pública del grupo.
// Sin código: con sesión devuelve "mis grupos" (para el dashboard).
import { handler, guardGet, requireKV, rateLimit, err, json, validCodigo,
  usuarioDeSesion, kvKey, kvGetJSON } from "../_seguridad.js";
import { cargarGrupo, vistaGrupo } from "./_grupo.js";

export default handler(async (req, res) => {
  if (!guardGet(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "grupos-ver", 120, 900))) return;
  const codigoRaw = req.query?.codigo;
  if (!codigoRaw) {
    const user = await usuarioDeSesion(req);
    if (!user) return err(res, 401, "Inicia sesión o indica un código de grupo.");
    const lista = await kvGetJSON(kvKey("grupos-usuario", user.id));
    return json(res, 200, { ok: true, grupos: Array.isArray(lista) ? lista : [] });
  }
  const codigo = validCodigo(codigoRaw);
  if (!codigo) return err(res, 400, "El código son 6 letras o números, como HKQR5Z.");
  const grupo = await cargarGrupo(codigo);
  if (!grupo) return err(res, 404, "No encontramos una salida con ese código.");
  return json(res, 200, { ok: true, grupo: vistaGrupo(grupo) });
});
