import type { Estado, Red, User } from "@prisma/client";
import { db } from "./db";
import { BOT_PUEDE, ESTADO_N, ETAPAS, ETAPAS_DRIVE, SIN_ENLACE, TIPO_N, redN } from "./etapas";
import { cuandoPub, esCorreccion, estadoEtapa, fmt, localAUtc, miembros, nombreGrupo, pubInfo, publicadas, redesDe, type PiezaE } from "./estado";
import { enviarWhatsApp } from "./whatsapp";
import { botUser } from "./socios";
import { cuandoTexto, notaPublica, zonaDe } from "./horarios";
import { asignarHueco, liberarHuecoSiPublicada, programable } from "./programar";

export type Entrada = {
  piezaId: number; etapa: string; estado?: Estado; red?: Red | null; enlace?: string; nota?: string;
  /** Solo publicaciones: fecha y hora en que salió en la red, "AAAA-MM-DDTHH:MM" en la zona horaria del socio. */
  publicadoEn?: string;
};

const cargar = (id: number) =>
  db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } } });

/** Valida y registra un avance. Devuelve un mensaje para mostrar. Lanza Error con el motivo si no se puede. */
export async function registrarAvance(u: User, x: Entrada, origen: "WEB" | "API", ip?: string, opc: { avisar?: boolean } = {}) {
  const p = await cargar(x.piezaId);
  if (!p) throw new Error("La pieza no existe.");
  const etapas = ETAPAS[p.tipo];
  const et = etapas.find((e) => e.k === x.etapa);
  if (!et) throw new Error("Esa etapa no corresponde a este tipo de pieza.");
  if (u.rol === "BOT" && !BOT_PUEDE.includes(et.k)) throw new Error("Muse solo puede registrar guion, narración, video, montaje, video final, texto y diseño.");

  const pub = et.k === "publica";
  const nuevo: Estado = pub ? "LISTO" : (x.estado as Estado);
  const nota = (x.nota ?? "").trim();
  const { s: antes } = estadoEtapa(p, et.k);
  // Al aprobar algo que estaba En revisión se reutiliza el enlace con el que se mandó a revisar.
  const previo = [...p.eventos].reverse().find((e) => e.etapa === et.k && e.enlace)?.enlace ?? "";
  const enlace = (x.enlace ?? "").trim() || (!pub && x.estado === "LISTO" && antes === "EN_REVISION" ? previo : "");
  let publicadoEn: Date | null = null;

  if (!nuevo || nuevo === "PENDIENTE") throw new Error("Elige el nuevo estado.");
  if (u.rol === "BOT" && (nuevo === "RECHAZADO" || (nuevo === "LISTO" && (et.aprueba || et.k === "idea"))))
    throw new Error("Muse no aprueba ni rechaza: deja la etapa «En revisión» y la aprueba James.");
  // Crónicas, 2026-12-10, decisión de James: si él lo crea, él lo aprueba.
  // James es el único aprobador y Leonard/Oswaldo ya no figuran en el proceso,
  // así que la vieja regla de "otro socio debe aprobarlo" lo dejaba bloqueado
  // para siempre. La regla se elimina: quien mandó una etapa a revisión
  // puede aprobarla él mismo. Muse (BOT) sigue sin poder aprobar ni rechazar.
  if (!pub && nuevo === antes) throw new Error(`La etapa ya está en «${ESTADO_N[antes]}».`);
  if (pub) {
    if (!x.red || !redesDe(p).includes(x.red)) throw new Error("Elige una de las redes de esta pieza.");
    if (publicadas(p)[x.red]) throw new Error(`Ya está registrada la publicación en ${redN(x.red)}.`);
    if (!/^https:\/\//.test(enlace)) throw new Error(`Pega el enlace de la publicación en ${redN(x.red)}.`);
    publicadoEn = x.publicadoEn ? fechaPub(x.publicadoEn, u.zonaHoraria) : new Date();
  } else if (nuevo === "LISTO" && !SIN_ENLACE.includes(et.k) && ETAPAS_DRIVE.includes(et.k) && !/^https:\/\/(drive|docs)\.google\.com\//.test(enlace)) {
    throw new Error("Para marcar «Listo» un guion, pega el enlace de Google Drive donde está el guion.");
  } else if (nuevo === "LISTO" && !SIN_ENLACE.includes(et.k) && !ETAPAS_DRIVE.includes(et.k) && !enlace && !/local:|workspace\//i.test(nota)) {
    // Narración, video, montaje y video final son archivos locales (sin Vercel Blob):
    // se marca Listo con la ruta local en la nota, por ejemplo «local: delivery/ep1.mp4».
    throw new Error("Para marcar «Listo» indica la ruta local del archivo en la nota, por ejemplo «local: delivery/ep1.mp4».");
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

  let despues = (await cargar(p.id))!;
  // Video final aprobado: la pieza recibe su día y hora de publicación (el siguiente hueco libre de su espacio).
  // Si aquí fallara, la aprobación ya quedó registrada y `/api/publicar` le da su hueco en la siguiente llamada.
  let publica = "";
  if (nuevo === "LISTO" && !pub && programable(despues)) {
    const cuando = await asignarHueco(p.id, { usuarioId: u.id, origen, ip }).catch(() => null);
    if (cuando) {
      despues = (await cargar(p.id))!;
      const esp = await db.espacio.findUnique({ where: { id: p.espacioId } });
      publica = ` ${notaPublica(cuando, zonaDe(esp ?? {}))}.`;
    }
  }
  // Publicada en todas sus redes antes de su hora: el horario vuelve a quedar libre (queda en la bitácora).
  let liberada = "";
  if (pub) {
    const hora = await liberarHuecoSiPublicada(p.id, { usuarioId: u.id, origen, ip }).catch(() => null);
    if (hora) {
      despues = (await cargar(p.id))!;
      const esp = await db.espacio.findUnique({ where: { id: p.espacioId } });
      liberada = ` Ya está en todas sus redes: se liberó su horario del ${cuandoTexto(hora, zonaDe(esp ?? {}))}.`;
    }
  }
  const avisos = opc.avisar === false ? 0 : await notificar(despues, ev.id);
  const sig = nuevo === "LISTO" && !pub ? etapas[etapas.indexOf(et) + 1] : undefined;
  const users = await db.user.findMany();
  const base = pub
    ? `Publicado en ${redN(x.red!)}: ${Object.keys(publicadas(despues)).length} de ${redesDe(p).length} redes.${liberada}`
    : `Registrado: ${et.n} → ${ESTADO_N[nuevo]}.${sig ? ` Sigue ${sig.n}: ${nombreGrupo(sig.grupo, users)}.` : ""}${publica}`;
  return { mensaje: `${base} WhatsApp a ${avisos} socio${avisos === 1 ? "" : "s"}.`, eventoId: ev.id };
}

/**
 * Publicación hecha por la app (Instagram, Facebook, YouTube) o aviso de que una red se sube a mano (TikTok).
 * Queda en la bitácora a nombre de Muse (origen API) y avisa por WhatsApp como cualquier avance.
 */
export async function registrarPublicacionAuto(piezaId: number, red: Red, x: { enlace?: string; nota: string; manual?: boolean; publicadoEn?: Date }) {
  const bot = await botUser();
  const p = (await cargar(piezaId))!;
  if (publicadas(p)[red]) return;
  const { s: antes } = estadoEtapa(p, "publica");
  const ev = await db.evento.create({
    data: {
      piezaId, etapa: "publica", red, usuarioId: bot.id, estadoAnterior: antes, estadoNuevo: x.manual ? "EN_CURSO" : "LISTO",
      enlace: x.enlace ?? null, nota: x.nota, origen: "API", publicadoEn: x.manual ? null : (x.publicadoEn ?? new Date()),
    },
  });
  await notificar((await cargar(piezaId))!, ev.id);
}

/** Convierte y valida la fecha y hora de publicación escrita por el socio. */
function fechaPub(s: string, tz: string): Date {
  const d = localAUtc(s, tz);
  if (!d) throw new Error("La fecha y hora de publicación no es válida.");
  if (+d > Date.now() + 5 * 60e3) throw new Error("La fecha de publicación no puede estar en el futuro.");
  if (+d < Date.now() - 90 * 864e5) throw new Error("La fecha de publicación tiene más de 90 días. Revísala.");
  return d;
}

export type Correccion = { piezaId: number; red: Red; enlace: string; publicadoEn?: string; nota: string };

/**
 * Corrige el enlace o la hora de una publicación ya registrada. No borra nada: agrega un evento nuevo
 * (la bitácora solo admite altas) y la ficha muestra el último enlace con el historial de correcciones.
 */
export async function corregirPublicacion(u: User, x: Correccion, ip?: string) {
  const p = await cargar(x.piezaId);
  if (!p) throw new Error("La pieza no existe.");
  const info = pubInfo(p)[x.red];
  if (!info) throw new Error(`Todavía no hay una publicación registrada en ${redN(x.red)}.`);
  const enlace = (x.enlace ?? "").trim(), nota = (x.nota ?? "").trim();
  if (!/^https:\/\//.test(enlace)) throw new Error("Pega el enlace correcto (empieza con https://).");
  const publicadoEn = x.publicadoEn ? fechaPub(x.publicadoEn, u.zonaHoraria) : null;
  const cambiaHora = !!publicadoEn && Math.abs(+publicadoEn - +info.cuando) >= 60e3;
  if (enlace === info.enlace && !cambiaHora) throw new Error("No cambiaste nada: el enlace y la hora son los mismos.");
  if (nota.length < 5) throw new Error("Escribe en la nota por qué se corrige.");

  const ev = await db.evento.create({
    data: {
      piezaId: p.id, etapa: "publica", red: x.red, usuarioId: u.id, estadoAnterior: "LISTO", estadoNuevo: "LISTO",
      enlace, nota, origen: "WEB", ip: ip ?? null, publicadoEn: cambiaHora ? publicadoEn : null,
    },
  });
  const avisos = await notificar((await cargar(p.id))!, ev.id);
  const que = [enlace !== info.enlace && "el enlace", cambiaHora && "la hora"].filter(Boolean).join(" y ");
  return { mensaje: `Corregido ${que} de ${redN(x.red)}. WhatsApp a ${avisos} socio${avisos === 1 ? "" : "s"}.` };
}

/** Crea y envía los avisos de un evento según las preferencias de cada socio. Devuelve cuántos se generaron. */
export async function notificar(p: PiezaE, eventoId: number, lote?: { linea: string; ruta: string }) {
  const ev = p.eventos.find((e) => e.id === eventoId)!;
  const users = await db.user.findMany();
  const socios = users.filter((u) => u.rol === "SOCIO" && u.activo);
  const etapas = ETAPAS[p.tipo];
  const et = etapas.find((e) => e.k === ev.etapa)!;
  const sig = ev.estadoNuevo === "LISTO" && !ev.red ? etapas[etapas.indexOf(et) + 1] : undefined;
  // El aviso de aprobación del video final lleva el día y la hora en que se publica.
  const tzEsp = sig?.k === "publica" && p.publicarEn ? zonaDe((await db.espacio.findUnique({ where: { id: p.espacioId } })) ?? {}) : null;
  const previewHost = process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL;
  const app = process.env.APP_URL || (previewHost ? `https://${previewHost}` : "");
  let n = 0;
  for (const s of socios) {
    if (s.avisoModo === "PAUSA") continue;
    if (s.id === ev.usuarioId && !s.avisoPropios) continue;
    const leToca = !!sig && miembros(sig.grupo, users).some((m) => m.id === s.id);
    const revision = ev.estadoNuevo === "EN_REVISION", rech = ev.estadoNuevo === "RECHAZADO";
    if (s.avisoModo === "TURNO" && !leToca && !revision && !rech && !lote) continue;
    const correccion = esCorreccion(p, ev);
    const linea = correccion
      ? `Corregida la publicación en ${redN(ev.red!)}: ${ev.nota ?? ""}`
      : ev.red && ev.estadoNuevo !== "LISTO"
      ? `Listo para subir a mano en ${redN(ev.red)}: video y texto en la ficha`
      : ev.red
      ? `Publicado en ${redN(ev.red)} el ${fmt(cuandoPub(ev), s.zonaHoraria)} (${Object.keys(publicadas(p)).length} de ${redesDe(p).length} redes)`
      : `${et.n}: ${ESTADO_N[ev.estadoAnterior]} → ${ESTADO_N[ev.estadoNuevo]}`;
    const extra = rech && ev.nota ? `\nMotivo: ${ev.nota}`
      : sig ? `\nSigue: ${sig.n} (${leToca ? "te toca a ti" : nombreGrupo(sig.grupo, users)})${tzEsp ? `\n${notaPublica(p.publicarEn!, tzEsp)}` : ""}`
      : revision ? `\nAprueba o rechaza aquí: ${app}/aprobar` : "";
    const texto = lote
      ? `*Crónicas del Tiempo · Bitácora*\n${lote.linea}\nPor ${ev.usuario.name} · ${fmt(ev.createdAt, s.zonaHoraria)}\nRevísalas aquí: ${app}${lote.ruta}`
      : `*Crónicas del Tiempo · Bitácora*\n${p.titulo} · ${TIPO_N[p.tipo]}\n${linea}\nPor ${ev.usuario.name} · ${fmt(ev.createdAt, s.zonaHoraria)}${extra}\nVer ficha: ${app}/pieza/${p.id}`;
    const r = await enviarWhatsApp(s.telefono, texto);
    await db.notificacion.create({ data: { eventoId, usuarioId: s.id, texto, enviado: r.ok, error: r.error ?? null, waId: r.waId ?? null } });
    n++;
  }
  return n;
}


