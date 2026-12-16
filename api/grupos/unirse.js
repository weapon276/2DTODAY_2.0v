// POST /api/grupos/unirse { codigo, tuNombre? } — canjea el código (HKQR5Z),
// reconoce el grupo y une: con sesión liga a la cuenta, sin sesión con nombre.
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validTexto, validCodigo, usuarioDeSesion, nuevoId } from "../_seguridad.js";
import { cargarGrupo, guardarGrupo, vistaGrupo, ligarGrupoAUsuario } from "./_grupo.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "grupos-unirse", 30, 900))) return;
  const body = await readBody(req, res); if (!body) return;
  const codigo = validCodigo(body.codigo);
  if (!codigo) return err(res, 400, "El código son 6 letras o números, como HKQR5Z.");
  const grupo = await cargarGrupo(codigo);
  if (!grupo) return err(res, 404, "No encontramos una salida con ese código. Revisa que esté bien escrito.");

  const user = await usuarioDeSesion(req);
  let miembro = user ? grupo.miembros.find((m) => m.id === user.id) : null;
  if (!miembro) {
    const tuNombre = user ? user.nombre : validTexto(body.tuNombre, 2, 80);
    if (!tuNombre) return err(res, 400, "Escribe tu nombre para unirte, o inicia sesión.");
    if (grupo.miembros.length >= 50) return err(res, 409, "Esta salida ya está llena (50 personas).");
    miembro = { id: user ? user.id : nuevoId(), nombre: tuNombre, tipo: user ? "cuenta" : "invitado" };
    grupo.miembros.push(miembro);
    await guardarGrupo(grupo);
  }
  if (user) await ligarGrupoAUsuario(user.id, codigo, grupo.nombre);
  return json(res, 200, { ok: true, codigo, miembroId: miembro.id, grupo: vistaGrupo(grupo) });
});
