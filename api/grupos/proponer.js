// POST /api/grupos/proponer { codigo, titulo, detalle?, miembroId? }
// Solo miembros del grupo (sesión o miembroId de invitado).
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validTexto, validCodigo, usuarioDeSesion, nuevoId } from "../_seguridad.js";
import { cargarGrupo, guardarGrupo, vistaGrupo, miembroDe } from "./_grupo.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "grupos-proponer", 60, 3600))) return;
  const body = await readBody(req, res); if (!body) return;
  const codigo = validCodigo(body.codigo);
  const titulo = validTexto(body.titulo, 2, 140);
  const detalle = body.detalle ? validTexto(body.detalle, 0, 500) : "";
  if (!codigo || !titulo || detalle === null)
    return err(res, 400, "Revisa el código y el título de la propuesta.");
  const grupo = await cargarGrupo(codigo);
  if (!grupo) return err(res, 404, "No encontramos una salida con ese código.");
  const miembro = miembroDe(grupo, await usuarioDeSesion(req), body);
  if (!miembro) return err(res, 403, "Primero únete a la salida con su código para proponer.");
  if (grupo.propuestas.length >= 100) return err(res, 409, "Esta salida ya tiene 100 propuestas.");
  grupo.propuestas.push({ id: nuevoId(), titulo, detalle, propuestoPor: miembro.id,
    votos: [miembro.id], creadaEn: new Date().toISOString() });
  await guardarGrupo(grupo);
  return json(res, 201, { ok: true, grupo: vistaGrupo(grupo) });
});
