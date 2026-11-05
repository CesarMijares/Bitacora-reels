import type { Estado, Red, User } from "@prisma/client";
import { db } from "./db";
import { BOT_PUEDE, ESTADO_N, ETAPAS, TIPO_N, redN } from "./etapas";
import { cuandoPub, estadoEtapa, fmt, localAUtc, miembros, nombreGrupo, publicadas, redesDe, type PiezaE } from "./estado";
import { enviarWhatsApp } from "./whatsapp";

export type Entrada = {
  piezaId: number; etapa: string; estado?: Estado; red?: Red | null; enlace?: string; nota?: string;
  /** Solo publicaciones: fecha y hora en que salió en la red, "AAAA-MM-DDTHH:MM" en la zona horaria del socio. */
  publicadoEn?: string;
};

const cargar = (id: number) =>
  db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } } });

/** Valida y registra un avance. Devuelve un mensaje para mostrar. Lanza Error con el motivo si no se puede. */
export async function registrarAvance(u: User, x: Entrada, origen: "WEB" | "API", ip?: string) {
  const p = await cargar(x.piezaId);
  if (!p) throw new Error("La pieza no existe.");
  const etapas = ETAPAS[p.tipo];
  const et = etapas.find((e) => e.k === x.etapa);
  if (!et) throw new Error("Esa etapa no corresponde a este tipo de pieza.");
  if (u.rol === "BOT" && !BOT_PUEDE.includes(et.k)) throw new Error("Claude solo puede registrar guion, video, texto y diseño.");

  const pub = et.k === "publica";
  const nuevo: Estado = pub ? "LISTO" : (x.estado as Estado);
  const enlace = (x.enlace ?? "").trim(), nota = (x.nota ?? "").trim();
  const { s: antes } = estadoEtapa(p, et.k);
  let publicadoEn: Date | null = null;

  if (!nuevo || nuevo === "PENDIENTE") throw new Error("Elige el nuevo estado.");
  if (!pub && nuevo === antes) throw new Error(`La etapa ya está en «${ESTADO_N[antes]}».`);
  if (pub) {
    if (!x.red || !redesDe(p).includes(x.red)) throw new Error("Elige una de las redes de esta pieza.");
    if (publicadas(p)[x.red]) throw new Error(`Ya está registrada la publicación en ${redN(x.red)}.`);
    if (!/^https:\/\//.test(enlace)) throw new Error(`Pega el enlace de la publicación en ${redN(x.red)}.`);
    if (x.publicadoEn) {
      publicadoEn = localAUtc(x.publicadoEn, u.zonaHoraria);
      if (!publicadoEn) throw new Error("La fecha y hora de publicación no es válida.");
      if (+publicadoEn > Date.now() + 5 * 60e3) throw new Error("La fecha de publicación no puede estar en el futuro.");
      if (+publicadoEn < Date.now() - 90 * 864e5) throw new Error("La fecha de publicación tiene más de 90 días. Revísala.");
    } else publicadoEn = new Date();
  } else if (nuevo === "LISTO" && !/^https:\/\/(drive|docs)\.google\.com\//.test(enlace)) {
    throw new Error("Para marcar «Listo» pega el enlace de Drive donde está el entregable.");
  }
  if (nuevo === "RECHAZADO" && nota.length < 5) throw new Error("Para rechazar escribe en la nota qué hay que corregir.");
  const previa = etapas.slice(0, etapas.indexOf(et)).find((e) => estadoEtapa(p, e.k).s !== "LISTO");
  if (previa && nuevo === "LISTO") throw new Error(`Antes hay que terminar «${previa.n}».`);

  const ev = await db.evento.create({
    data: {
      piezaId: p.id, etapa: et.k, red: pub ? x.red : null, usuarioId: u.id,
      estadoAnterior: antes, estadoNuevo: nuevo, nota: nota || null, enlace: enlace || null, origen, ip: ip ?? null, publicadoEn,
    },
    include: { usuario: true },
  });

  const despues = (await cargar(p.id))!;
  const avisos = await notificar(despues, ev.id);
  const sig = nuevo === "LISTO" && !pub ? etapas[etapas.indexOf(et) + 1] : undefined;
  const users = await db.user.findMany();
  const base = pub
    ? `Publicado en ${redN(x.red!)}: ${Object.keys(publicadas(despues)).length} de ${redesDe(p).length} redes.`
    : `Registrado: ${et.n} → ${ESTADO_N[nuevo]}.${sig ? ` Sigue ${sig.n}: ${nombreGrupo(sig.grupo, users)}.` : ""}`;
  return { mensaje: `${base} WhatsApp a ${avisos} socio${avisos === 1 ? "" : "s"}.`, eventoId: ev.id };
}

/** Crea y envía los avisos de un evento según las preferencias de cada socio. Devuelve cuántos se generaron. */
async function notificar(p: PiezaE, eventoId: number) {
  const ev = p.eventos.find((e) => e.id === eventoId)!;
  const users = await db.user.findMany();
  const socios = users.filter((u) => u.rol === "SOCIO" && u.activo);
  const etapas = ETAPAS[p.tipo];
  const et = etapas.find((e) => e.k === ev.etapa)!;
  const sig = ev.estadoNuevo === "LISTO" && !ev.red ? etapas[etapas.indexOf(et) + 1] : undefined;
  const previewHost = process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL;
  const app = process.env.APP_URL || (previewHost ? `https://${previewHost}` : "");
  let n = 0;
  for (const s of socios) {
    if (s.avisoModo === "PAUSA") continue;
    if (s.id === ev.usuarioId && !s.avisoPropios) continue;
    const leToca = !!sig && miembros(sig.grupo, users).some((m) => m.id === s.id);
    const revision = ev.estadoNuevo === "EN_REVISION", rech = ev.estadoNuevo === "RECHAZADO";
    if (s.avisoModo === "TURNO" && !leToca && !revision && !rech) continue;
    const linea = ev.red
      ? `Publicado en ${redN(ev.red)} el ${fmt(cuandoPub(ev), s.zonaHoraria)} (${Object.keys(publicadas(p)).length} de ${redesDe(p).length} redes)`
      : `${et.n}: ${ESTADO_N[ev.estadoAnterior]} → ${ESTADO_N[ev.estadoNuevo]}`;
    const extra = rech && ev.nota ? `\nMotivo: ${ev.nota}`
      : sig ? `\nSigue: ${sig.n} (${leToca ? "te toca a ti" : nombreGrupo(sig.grupo, users)})`
      : revision ? "\nNecesita aprobación de un socio." : "";
    const texto = `*Bitácora Reels 3D*\n${p.titulo} · ${TIPO_N[p.tipo]}\n${linea}\nPor ${ev.usuario.name} · ${fmt(ev.createdAt, s.zonaHoraria)}${extra}\nVer ficha: ${app}/pieza/${p.id}`;
    const r = await enviarWhatsApp(s.telefono, texto);
    await db.notificacion.create({ data: { eventoId, usuarioId: s.id, texto, enviado: r.ok, error: r.error ?? null } });
    n++;
  }
  return n;
}


