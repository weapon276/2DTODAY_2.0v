// POST /api/grupos/votar { codigo, propuestaId, miembroId? } — alterna el voto.
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validCodigo, validId, usuarioDeSesion } from "../_seguridad.js";
import { cargarGrupo, guardarGrupo, vistaGrupo, miembroDe } from "./_grupo.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "grupos-votar", 120, 3600))) return;
  const body = await readBody(req, res); if (!body) return;
  const codigo = validCodigo(body.codigo);
  const propuestaId = validId(body.propuestaId, 64);
  if (!codigo || !propuestaId) return err(res, 400, "Revisa el código y la propuesta.");
  const grupo = await cargarGrupo(codigo);
  if (!grupo) return err(res, 404, "No encontramos una salida con ese código.");
  const miembro = miembroDe(grupo, await usuarioDeSesion(req), body);
  if (!miembro) return err(res, 403, "Primero únete a la salida con su código para votar.");
  const propuesta = grupo.propuestas.find((p) => p.id === propuestaId);
  if (!propuesta) return err(res, 404, "Esa propuesta ya no existe.");
  const i = propuesta.votos.indexOf(miembro.id);
  if (i >= 0) propuesta.votos.splice(i, 1); else propuesta.votos.push(miembro.id);
  await guardarGrupo(grupo);
  return json(res, 200, { ok: true, grupo: vistaGrupo(grupo) });
});
