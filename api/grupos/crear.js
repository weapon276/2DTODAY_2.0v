// POST /api/grupos/crear { nombre, tuNombre? } → { codigo tipo HKQR5Z, miembroId, grupo }
// Con sesión se liga a la cuenta; sin sesión, como invitado con nombre.
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validTexto, usuarioDeSesion, nuevoId, nuevoCodigoGrupo, kvSetJSON } from "../_seguridad.js";
import { grupoKey, vistaGrupo, ligarGrupoAUsuario } from "./_grupo.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "grupos-crear", 20, 3600))) return;
  const body = await readBody(req, res); if (!body) return;
  const nombre = validTexto(body.nombre, 2, 80);
  if (!nombre) return err(res, 400, "Ponle un nombre a la salida (2 a 80 caracteres).");
  const user = await usuarioDeSesion(req);
  const tuNombre = user ? user.nombre : validTexto(body.tuNombre, 2, 80);
  if (!tuNombre) return err(res, 400, "Escribe tu nombre o inicia sesión para crear la salida.");
  const miembro = { id: user ? user.id : nuevoId(), nombre: tuNombre, tipo: user ? "cuenta" : "invitado" };

  for (let intento = 0; intento < 8; intento++) {
    const grupo = { codigo: nuevoCodigoGrupo(), nombre, creadoEn: new Date().toISOString(),
      creadoPor: miembro.id, miembros: [miembro], propuestas: [] };
    if (await kvSetJSON(grupoKey(grupo.codigo), grupo, { nx: true })) {
      if (user) await ligarGrupoAUsuario(user.id, grupo.codigo, nombre);
      return json(res, 201, { ok: true, codigo: grupo.codigo, miembroId: miembro.id, grupo: vistaGrupo(grupo) });
    }
  }
  return err(res, 500, "No se pudo generar un código. Inténtalo de nuevo.");
});
