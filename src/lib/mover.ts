import type { User } from "@prisma/client";
import { db } from "./db";
import { ETAPAS } from "./etapas";
import { estadoEtapa } from "./estado";
import { evaluarMovimiento, type TipoMovimiento } from "./flujo";
import { fijarHora } from "./programar";
import { registrarAvance } from "./registrar";

export type Mover = { destino: string; nota?: string; desde?: string };
export type ResMover = { status: number; cuerpo: { ok?: string; error?: string; tipo?: TipoMovimiento } };

/** Mínimo de la nota al devolver una pieza: es lo que la producción diaria lee para corregirla. */
export const NOTA_MIN_RETROCESO = 10;

const cargar = (id: number) =>
  db.pieza.findUnique({
    where: { id },
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, publicaciones: true },
  });

/**
 * Mueve una pieza a otra columna del tablero. Vuelve a evaluar la regla con los datos frescos de la base
 * (409 si ya no se puede) y registra el cambio con `registrarAvance`, la misma función de los botones
 * Aprobar y Rechazar de la ficha: mismas validaciones y mismo WhatsApp a los socios.
 */
export async function moverPieza(u: User, piezaId: number, x: Mover, ip?: string): Promise<ResMover> {
  const p = await cargar(piezaId);
  if (!p) return { status: 404, cuerpo: { error: "La pieza no existe." } };
  const m = evaluarMovimiento(p, x.destino, { desde: x.desde, usuarioId: u.id });
  if (!m.permitido) return { status: 409, cuerpo: { error: `${m.motivo}.`, tipo: m.tipo } };

  const nota = (x.nota ?? "").trim();
  if (m.tipo === "retroceder" && nota.length < NOTA_MIN_RETROCESO)
    return { status: 422, cuerpo: { error: `Para devolver la pieza escribe una nota de al menos ${NOTA_MIN_RETROCESO} caracteres con lo que hay que corregir.`, tipo: m.tipo } };

  const etapas = ETAPAS[p.tipo];
  const destino = etapas.find((e) => e.k === x.destino)!;
  try {
    if (m.tipo === "retroceder") {
      // 1. Rechazo de la etapa de destino, con la nota: la producción diaria la corrige como cualquier rechazo.
      const r = await registrarAvance(u, { piezaId, etapa: destino.k, estado: "RECHAZADO", nota }, "WEB", ip);
      // 2. Las etapas posteriores vuelven a Pendiente (la bitácora no borra nada: se agrega un evento por etapa).
      const posteriores = etapas.slice(etapas.indexOf(destino) + 1).filter((e) => estadoEtapa(p, e.k).s !== "PENDIENTE");
      await db.$transaction([
        db.evento.createMany({
          data: posteriores.map((e) => ({
            piezaId, etapa: e.k, usuarioId: u.id, estadoAnterior: estadoEtapa(p, e.k).s, estadoNuevo: "PENDIENTE" as const,
            nota: `Vuelve a Pendiente: la pieza se devolvió a ${destino.n}.`, origen: "WEB" as const, ip: ip ?? null,
          })),
        }),
        // Avisos de «subir a mano» e intentos fallidos de publicación: se reinician para cuando el video se apruebe otra vez.
        db.publicacionRed.deleteMany({ where: { piezaId, estado: { in: ["MANUAL", "ERROR"] } } }),
      ]);
      // Si ya tenía día y hora de publicación, el horario queda libre; al aprobarse otra vez recibe el siguiente hueco.
      if (p.publicarEn) await fijarHora(piezaId, null, { usuarioId: u.id, origen: "WEB", ip });
      return { status: 200, cuerpo: { ok: `Devuelta a ${destino.n}. ${r.mensaje.replace(/^Registrado: [^.]*\.\s*/, "")}`, tipo: m.tipo } };
    }

    let mensaje = `Ya está en ${destino.n}.`;
    if (m.tipo === "aprobar_y_avanzar") {
      // Aprobación de la etapa actual, igual que el botón Aprobar de la ficha.
      mensaje = (await registrarAvance(u, { piezaId, etapa: m.desde!, estado: "LISTO", nota }, "WEB", ip)).mensaje;
    }
    // Inicio de la etapa siguiente: queda anotado quién la pasó y cuándo. El estado sigue Pendiente
    // para que la producción diaria (o el socio responsable) la tome como siempre.
    // En Publicación no hace falta: ahí la bitácora ya anota el día y la hora en que sale.
    const despues = (await cargar(piezaId))!;
    const { s, last } = estadoEtapa(despues, destino.k);
    if (destino.k !== "publica" && s === "PENDIENTE" && !last)
      await db.evento.create({
        data: {
          piezaId, etapa: destino.k, usuarioId: u.id, estadoAnterior: "PENDIENTE", estadoNuevo: "PENDIENTE",
          nota: `Pasa a ${destino.n} desde el tablero.`, origen: "WEB", ip: ip ?? null,
        },
      });
    return { status: 200, cuerpo: { ok: mensaje, tipo: m.tipo } };
  } catch (e) {
    // registrarAvance explica por qué no se pudo (por ejemplo, alguien la cambió en este mismo instante).
    return { status: 422, cuerpo: { error: (e as Error).message, tipo: m.tipo } };
  }
}
