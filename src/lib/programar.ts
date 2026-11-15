/**
 * Hora de publicación de cada pieza (`Pieza.publicarEn`): asignación automática del siguiente hueco libre,
 * cambios a mano desde la ficha y carga inicial. La regla está en `siguienteHueco` (src/lib/horarios.ts).
 * Cada cambio deja un evento en la bitácora con la nota «Se publica el <día> a las <hora>».
 */
import { Prisma, type Origen } from "@prisma/client";
import { db } from "./db";
import { estadoEtapa, publicadas, redesDe, type PiezaE } from "./estado";
import { cuandoTexto, notaPublica, siguienteHueco, zonaDe } from "./horarios";
import { botUser } from "./socios";
import { ETAPA_FINAL, TIPOS_AUTO } from "./etapas";

/**
 * Pieza que la publicación automática saca sola: Video 3D con el «Video final» aprobado, o imagen o carrusel
 * con el «Arte final» aprobado, y con redes por publicar.
 */
export const programable = (p: PiezaE) => {
  const final = ETAPA_FINAL[p.tipo];
  return !!final && estadoEtapa(p, final).s === "LISTO" && Object.keys(publicadas(p)).length < redesDe(p).length;
};

const cargar = (id: number) =>
  db.pieza.findUnique({
    where: { id },
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, espacio: true, publicaciones: { select: { id: true } } },
  });
type Cargada = NonNullable<Awaited<ReturnType<typeof cargar>>>;

/** Si ya salió (o está saliendo) en alguna red, la hora no se mueve: la publicación tiene que terminar. */
const yaEmpezo = (p: Cargada) => p.publicaciones.length > 0 || Object.keys(publicadas(p)).length > 0;
const esDuplicado = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const diaDe = (p: Cargada) => p.fechaPublicacion.toISOString().slice(0, 10);

type Quien = { usuarioId: string; origen?: Origen; ip?: string | null };

/** Guarda la hora (o la quita) y deja el evento en la bitácora. El estado de la etapa «Publicación» no cambia. */
async function guardar(p: Cargada, cuando: Date | null, q: Quien) {
  const s = estadoEtapa(p, "publica").s;
  await db.$transaction([
    db.pieza.update({ where: { id: p.id }, data: { publicarEn: cuando } }),
    db.evento.create({
      data: {
        piezaId: p.id, etapa: "publica", usuarioId: q.usuarioId, estadoAnterior: s, estadoNuevo: s, origen: q.origen ?? "WEB", ip: q.ip ?? null,
        nota: cuando ? notaPublica(cuando, zonaDe(p.espacio)) : "Se quitó la hora de publicación.",
      },
    }),
  ]);
}

/**
 * Pone a la pieza el siguiente hueco libre de su espacio. Si ya tiene hora no la toca, salvo con `reasignar`
 * (botón «Siguiente hueco libre» o cambio de la fecha de la pieza). Devuelve la hora que queda.
 */
export async function asignarHueco(piezaId: number, q: Quien, opc: { reasignar?: boolean; ahora?: Date } = {}): Promise<Date | null> {
  for (let intento = 0; intento < 5; intento++) {
    const p = await cargar(piezaId);
    if (!p) return null;
    if (p.publicarEn && (!opc.reasignar || yaEmpezo(p))) return p.publicarEn;
    const ahora = opc.ahora ?? new Date();
    const otras = await db.pieza.findMany({
      where: { espacioId: p.espacioId, id: { not: p.id }, publicarEn: { gte: ahora } },
      select: { publicarEn: true },
    });
    const hueco = siguienteHueco(p.espacio, { dia: diaDe(p), ahora }, otras.map((o) => o.publicarEn!));
    if (p.publicarEn && +p.publicarEn === +hueco) return hueco;
    try {
      await guardar(p, hueco, q);
      return hueco;
    } catch (e) {
      if (!esDuplicado(e)) throw e; // otra pieza tomó ese horario en el mismo instante: se busca el siguiente
    }
  }
  throw new Error("No se pudo reservar un horario. Inténtalo de nuevo.");
}

/** Cambio a mano desde la ficha: un día y hora concretos, o `null` para quitar la hora. */
export async function fijarHora(piezaId: number, cuando: Date | null, q: Quien) {
  const p = await cargar(piezaId);
  if (!p) throw new Error("La pieza no existe.");
  if (yaEmpezo(p)) throw new Error("La pieza ya empezó a publicarse: la hora no se puede cambiar.");
  if (!cuando) {
    if (!p.publicarEn) throw new Error("La pieza no tiene hora de publicación.");
    return guardar(p, null, q);
  }
  if (+cuando <= Date.now()) throw new Error("Esa hora ya pasó. Elige una hora futura o usa «Siguiente hueco libre».");
  if (p.publicarEn && +p.publicarEn === +cuando) throw new Error("La pieza ya tiene esa hora.");
  const ocupa = await db.pieza.findFirst({ where: { espacioId: p.espacioId, id: { not: p.id }, publicarEn: cuando }, select: { titulo: true } });
  if (ocupa) throw new Error(`Ese horario ya lo tiene «${ocupa.titulo}». Elige otro.`);
  try {
    await guardar(p, cuando, q);
  } catch (e) {
    if (esDuplicado(e)) throw new Error("Otra pieza acaba de tomar ese horario. Elige otro.");
    throw e;
  }
}

/**
 * Da su hueco a todas las piezas aprobadas y sin publicar que no tienen hora, por orden de fecha
 * (las atrasadas van al primer hueco libre desde ahora). La usan `/api/publicar` y la carga inicial del build.
 */
export async function asignarHuecosPendientes(espacioId?: number) {
  const ps = await db.pieza.findMany({
    where: { tipo: { in: TIPOS_AUTO }, publicarEn: null, ...(espacioId ? { espacioId } : {}) },
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ fechaPublicacion: "asc" }, { id: "asc" }],
  });
  const sinHora = ps.filter(programable);
  if (!sinHora.length) return 0;
  const bot = await botUser();
  let n = 0;
  for (const p of sinHora) if (await asignarHueco(p.id, { usuarioId: bot.id, origen: "API" })) n++;
  return n;
}

/**
 * Libera el hueco: si la pieza quedó publicada en todas sus redes antes de su hora (por ejemplo, a mano), se le
 * quita `publicarEn` para que ese horario vuelva a estar libre para otra pieza. Queda en la bitácora.
 * Devuelve la hora liberada, o null si no había nada que liberar.
 */
export async function liberarHuecoSiPublicada(piezaId: number, q: Quien, ahora = new Date()): Promise<Date | null> {
  const p = await cargar(piezaId);
  if (!p?.publicarEn || +p.publicarEn <= +ahora) return null;
  const redes = redesDe(p);
  if (!redes.length || Object.keys(publicadas(p)).length < redes.length) return null;
  const hora = p.publicarEn;
  const s = estadoEtapa(p, "publica").s;
  const [r] = await db.$transaction([
    // Solo si la hora sigue siendo la misma (otro proceso pudo cambiarla entre la lectura y aquí).
    db.pieza.updateMany({ where: { id: p.id, publicarEn: hora }, data: { publicarEn: null } }),
    db.evento.create({
      data: {
        piezaId: p.id, etapa: "publica", usuarioId: q.usuarioId, estadoAnterior: s, estadoNuevo: s, origen: q.origen ?? "WEB", ip: q.ip ?? null,
        nota: `Ya está publicada en todas sus redes: se liberó su horario del ${cuandoTexto(hora, zonaDe(p.espacio))} para otra pieza.`,
      },
    }),
  ]);
  return r.count ? hora : null;
}

/**
 * Barrido de seguridad (lo llama `/api/publicar`): libera la hora de las piezas que ya se publicaron en todas
 * sus redes antes de su hora, por si se registraron por un camino que no la liberó.
 */
export async function liberarHuecosPublicados(ahora = new Date()) {
  const ps = await db.pieza.findMany({
    where: { tipo: { in: TIPOS_AUTO }, publicarEn: { gt: ahora } },
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } },
  });
  const listas = ps.filter((p) => redesDe(p).length && Object.keys(publicadas(p)).length >= redesDe(p).length);
  if (!listas.length) return 0;
  const bot = await botUser();
  let n = 0;
  for (const p of listas) if (await liberarHuecoSiPublicada(p.id, { usuarioId: bot.id, origen: "API" }, ahora)) n++;
  return n;
}
