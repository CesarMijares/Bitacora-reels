import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { rendimientoDe } from "@/lib/rendimiento-datos";

/**
 * Rendimiento por horario de cada espacio activo, para el resumen semanal de Claude: la tabla, el aviso
 * («El horario 12:30 rinde 40 % menos. ¿Probar 13:30?») y la prueba en curso. Solo lectura: el cambio de
 * horario lo confirma un socio en la pantalla «Rendimiento».
 */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const espacios = await db.espacio.findMany({ where: { activo: true }, orderBy: { id: "asc" } });
  return json(await Promise.all(espacios.map(async (e) => {
    const r = await rendimientoDe(e);
    return { espacio: { id: e.id, slug: e.slug, nombre: e.nombre }, horarios: r.horarios, tabla: r.tabla, aviso: r.aviso?.texto ?? null, prueba: r.prueba, resultadoPrueba: r.resultado };
  })));
}
