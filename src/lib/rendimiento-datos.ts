/** Rendimiento de un espacio: lee las métricas guardadas y arma la tabla, el aviso y la prueba en curso. */
import type { Espacio } from "@prisma/client";
import { db } from "./db";
import { horariosDe } from "./horarios";
import { avisoHorario, leerPrueba, resultadoPrueba, tablaHorarios, type Medida } from "./rendimiento";

const DIAS = 120; // ventana de datos que se compara

export async function medidasDe(espacioId: number, ahora = new Date()): Promise<Medida[]> {
  return db.metrica.findMany({
    where: { pieza: { espacioId }, publicadoEn: { gte: new Date(+ahora - DIAS * 864e5) } },
    select: { piezaId: true, red: true, horario: true, publicadoEn: true, corte: true, horas: true, vistas: true },
  });
}

export async function rendimientoDe(e: Espacio, ahora = new Date()) {
  const ms = await medidasDe(e.id, ahora);
  const horarios = horariosDe(e), prueba = leerPrueba(e.pruebaHorario);
  return {
    medidas: ms, horarios, prueba,
    tabla: tablaHorarios(ms, horarios, ahora),
    // Con una prueba en curso no se propone otro cambio: primero se decide esa.
    aviso: prueba ? null : avisoHorario(ms, horarios, ahora),
    resultado: prueba ? resultadoPrueba(prueba, ms, ahora) : null,
  };
}
