"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import type { AvisoModo, Estado, Red, TipoPieza } from "@prisma/client";
import { db } from "@/lib/db";
import { corregirPublicacion, registrarAvance } from "@/lib/registrar";
import { socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { estaPausada } from "@/lib/espacios-datos";
import { ETAPA_FINAL, REDES, esVideo } from "@/lib/etapas";
import { cuandoTexto, esHorarioDelEspacio, horariosDe, instante, siguienteHorario, zonaDe } from "@/lib/horarios";
import { asignarHueco, fijarHora } from "@/lib/programar";
import { ttAuditada, ttCreador } from "@/lib/publicar/tiktok";
import { privacidadN, validarFicha, type CreadorTikTok, type FichaTikTok } from "@/lib/publicar/tiktok-logica";

export type Res = { ok?: string; error?: string } | null;

export async function accionRegistrar(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const r = await registrarAvance(
      u,
      {
        piezaId: Number(f.get("pieza")),
        etapa: String(f.get("etapa") ?? ""),
        estado: (f.get("estado") as Estado) || undefined,
        red: (f.get("red") as Red) || null,
        enlace: String(f.get("enlace") ?? ""),
        nota: String(f.get("nota") ?? ""),
        publicadoEn: String(f.get("publicadoEn") ?? ""),
      },
      "WEB",
      ip,
    );
    revalidatePath("/", "layout");
    return { ok: r.mensaje };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const NuevaPieza = z.object({
  titulo: z.string().trim().min(5, "Escribe el título de la pieza."),
  tipo: z.enum(["EPISODIO_LARGO", "SHORT_YT", "IMAGEN", "CARRUSEL"]),
  redes: z.array(z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK", "LINKEDIN"])).min(1, "Elige al menos una red donde se va a publicar."),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha de publicación."),
  formato: z.string().min(1),
  medida: z.coerce.number().int().positive().optional(),
  serie: z.string().trim().optional(),
});

export async function accionNuevaPieza(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const r = NuevaPieza.safeParse({
    titulo: f.get("titulo"), tipo: f.get("tipo"), redes: f.getAll("redes"), fecha: f.get("fecha"),
    formato: f.get("formato"), medida: f.get("medida") || undefined, serie: f.get("serie") || undefined,
  });
  if (!r.success) return { error: r.error.issues[0].message };
  const d = r.data;
  const tipo = d.tipo as TipoPieza;
  const esp = await espacioActivo();
  const conTipo = d.redes.filter((x) => esVideo(tipo) || !REDES.find((y) => y.k === x)?.soloVideo) as Red[];
  if (!conTipo.length) return { error: "YouTube solo admite video: elige otra red." };
  const redes = conTipo.filter((x) => !estaPausada(esp, x));
  if (!redes.length) return { error: `Las redes elegidas están en pausa en ${esp.nombre}. Elige otra.` };
  const sp = d.serie?.match(/^(.*?)\s+(\S+)$/);
  const p = await db.pieza.create({
    data: {
      titulo: d.titulo, tipo, redes, formato: d.formato, fechaPublicacion: new Date(d.fecha + "T00:00:00Z"),
      duracionSeg: esVideo(tipo) ? d.medida ?? 60 : null, laminas: tipo === "CARRUSEL" ? d.medida ?? 7 : null,
      serie: sp?.[1] ?? null, parte: sp?.[2] ?? null, creadoPorId: u.id, espacioId: esp.id,
    },
  });
  // Aviso de tema parecido
  const palabras = d.titulo.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
  const otras = await db.pieza.findMany({ where: { id: { not: p.id }, espacioId: esp.id }, select: { titulo: true } });
  const par = otras.find((o) => palabras.filter((w) => o.titulo.toLowerCase().includes(w)).length >= 2);
  revalidatePath("/", "layout");
  return { ok: `Agregada a ${esp.nombre}: «${p.titulo}».${par ? ` Ojo: se parece a «${par.titulo}».` : ""}` };
}

// Edición de los datos de una pieza. El tipo no se edita: de él dependen las etapas y la bitácora.
// Cada campo que cambia queda en CambioPieza (quién, cuándo, antes y después).
const EditarPieza = z.object({
  id: z.coerce.number().int().positive("Pieza no válida."),
  titulo: z.string().trim().min(5, "Escribe un título de al menos 5 caracteres.").max(200, "El título no puede superar 200 caracteres."),
  redes: z.array(z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK", "LINKEDIN"])).min(1, "Elige al menos una red."),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha válida."),
  formato: z.string().trim().min(1, "Elige el formato."),
  medida: z.coerce.number().int().positive("La duración o las láminas deben ser un número mayor que cero.").optional(),
  serie: z.string().trim().max(100).optional(),
  carpeta: z.string().trim().max(500).optional(),
});

export async function accionEditarPieza(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const r = EditarPieza.safeParse({
    id: f.get("id"), titulo: f.get("titulo"), redes: f.getAll("redes"), fecha: f.get("fecha"), formato: f.get("formato"),
    medida: f.get("medida") || undefined, serie: f.get("serie") ?? undefined, carpeta: f.get("carpeta") ?? undefined,
  });
  if (!r.success) return { error: r.error.issues[0].message };
  const d = r.data;
  const fecha = new Date(`${d.fecha}T00:00:00.000Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== d.fecha) return { error: "La fecha indicada no existe." };
  if (new Set(d.redes).size !== d.redes.length) return { error: "Una red está seleccionada más de una vez." };
  const carpeta = d.carpeta || null;
  if (carpeta && !/^https:\/\/(drive|docs)\.google\.com\//.test(carpeta)) return { error: "La carpeta debe ser un enlace de Google Drive." };

  const pieza = await db.pieza.findUnique({
    where: { id: d.id },
    include: { eventos: { where: { etapa: "publica", estadoNuevo: "LISTO", red: { not: null } }, select: { red: true } } },
  });
  if (!pieza) return { error: "No encontramos esa pieza." };
  const redes = d.redes as Red[];
  if (!esVideo(pieza.tipo) && redes.some((red) => REDES.find((o) => o.k === red)?.soloVideo)) {
    return { error: "YouTube solo admite video. Quita esa red." };
  }
  const publicadas = new Set(pieza.eventos.flatMap((e) => (e.red ? [e.red] : [])));
  if ([...publicadas].some((red) => !redes.includes(red))) return { error: "No puedes quitar una red donde ya se registró una publicación." };

  const sp = d.serie?.match(/^(.*?)\s+(\S+)$/);
  const serie = d.serie ? (sp?.[1] ?? d.serie) : null, parte = d.serie ? (sp?.[2] ?? null) : null;
  const nuevo = {
    titulo: d.titulo, fechaPublicacion: fecha, redes, formato: d.formato, carpetaDrive: carpeta, serie, parte,
    duracionSeg: esVideo(pieza.tipo) ? d.medida ?? pieza.duracionSeg : null,
    laminas: pieza.tipo === "CARRUSEL" ? d.medida ?? pieza.laminas : null,
  };
  const txt = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : Array.isArray(v) ? [...v].sort().join(", ") : String(v));
  const CAMPOS: [keyof typeof nuevo, string][] = [
    ["titulo", "Título"], ["fechaPublicacion", "Fecha de publicación"], ["redes", "Redes"], ["formato", "Formato"],
    ["duracionSeg", "Duración (s)"], ["laminas", "Láminas"], ["serie", "Serie"], ["parte", "Parte"], ["carpetaDrive", "Carpeta de Drive"],
  ];
  const cambios = CAMPOS.flatMap(([k, n]) => {
    const antes = txt(pieza[k]), despues = txt(nuevo[k]);
    return antes === despues ? [] : [{ piezaId: pieza.id, usuarioId: u.id, campo: n, antes, despues }];
  });
  if (!cambios.length) return { ok: "No había cambios que guardar." };

  try {
    await db.$transaction([db.pieza.update({ where: { id: d.id }, data: nuevo }), db.cambioPieza.createMany({ data: cambios })]);
  } catch {
    return { error: "No se pudieron guardar los cambios. Inténtalo de nuevo." };
  }
  // Si cambió la fecha y la pieza tenía hora de publicación, se recalcula con la regla del siguiente hueco libre.
  let hora = "";
  if (pieza.publicarEn && +pieza.fechaPublicacion !== +fecha) {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null;
    const cuando = await asignarHueco(pieza.id, { usuarioId: u.id, ip }, { reasignar: true }).catch(() => null);
    const esp = await db.espacio.findUnique({ where: { id: pieza.espacioId } });
    if (cuando && +cuando !== +pieza.publicarEn) hora = ` Nueva hora de publicación: ${cuandoTexto(cuando, zonaDe(esp ?? {}))}.`;
  }
  revalidatePath("/", "layout");
  return { ok: `Cambios guardados: ${cambios.map((c) => c.campo).join(", ")}.${hora}` };
}

export async function accionPrefs(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const modo = String(f.get("modo")) as AvisoModo;
  if (!["TODOS", "TURNO", "PAUSA"].includes(modo)) return { error: "Opción no válida." };
  const tel = String(f.get("telefono") ?? "").trim();
  if (tel && !/^\+\d{8,15}$/.test(tel.replace(/\s/g, ""))) return { error: "Escribe el teléfono con código de país, por ejemplo +593991234567." };
  await db.user.update({ where: { id: u.id }, data: { avisoModo: modo, avisoPropios: f.get("propios") === "on", telefono: tel.replace(/\s/g, "") } });
  revalidatePath("/avisos");
  return { ok: "Preferencias guardadas." };
}

/** Cualquier socio puede corregir el WhatsApp de otro socio (todos tienen el mismo acceso). */
export async function accionTelefonoSocio(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const id = String(f.get("id") ?? "");
  const tel = String(f.get("telefono") ?? "").replace(/[\s-]/g, "");
  if (!/^\+\d{8,15}$/.test(tel)) return { error: "Escribe el teléfono con + y código de país, por ejemplo +573001234567." };
  const s = await db.user.findUnique({ where: { id } });
  if (!s || s.rol !== "SOCIO") return { error: "Socio no encontrado." };
  await db.user.update({ where: { id }, data: { telefono: tel } });
  revalidatePath("/avisos");
  return { ok: `WhatsApp de ${s.name} actualizado.` };
}

/** Corrige el enlace o la hora de una publicación ya registrada (agrega un evento; no borra el anterior). */
export async function accionCorregirPub(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const r = await corregirPublicacion(u, {
      piezaId: Number(f.get("pieza")),
      red: String(f.get("red") ?? "") as Red,
      enlace: String(f.get("enlace") ?? ""),
      publicadoEn: String(f.get("publicadoEn") ?? ""),
      nota: String(f.get("nota") ?? ""),
    }, ip);
    revalidatePath("/", "layout");
    return { ok: r.mensaje };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Aprobar o rechazar la etapa que está En revisión (desde la cola «Por aprobar» o la ficha). */
export async function accionAprobar(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const decision = String(f.get("decision") ?? "");
  if (decision !== "aprobar" && decision !== "rechazar") return { error: "Elige aprobar o rechazar." };
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const r = await registrarAvance(u, {
      piezaId: Number(f.get("pieza")),
      etapa: String(f.get("etapa") ?? ""),
      estado: decision === "aprobar" ? "LISTO" : "RECHAZADO",
      enlace: String(f.get("enlace") ?? ""),
      nota: String(f.get("nota") ?? ""),
    }, "WEB", ip);
    revalidatePath("/", "layout");
    return { ok: r.mensaje };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Aprueba de una vez todas las ideas que propuso Muse (sin un WhatsApp por cada una). */
export async function accionAprobarIdeas(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const ids = f.getAll("ids").map(Number).filter(Number.isInteger);
  if (!ids.length) return { error: "No hay ideas seleccionadas." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? undefined;
  let ok = 0;
  const errores: string[] = [];
  for (const id of ids) {
    try {
      await registrarAvance(u, { piezaId: id, etapa: "idea", estado: "LISTO", nota: "Aprobada en lote" }, "WEB", ip, { avisar: false });
      ok++;
    } catch (e) {
      errores.push(`#${id}: ${(e as Error).message}`);
    }
  }
  revalidatePath("/", "layout");
  return errores.length
    ? { error: `Aprobaste ${ok}. No se pudieron aprobar ${errores.length}: ${errores.join(" · ")}` }
    : { ok: `Aprobaste ${ok} idea${ok === 1 ? "" : "s"}. Muse empieza los guiones por orden de fecha.` };
}

/** Textos de publicación por red (los que usa la publicación automática y el kit de TikTok). */
export async function accionTextos(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const id = Number(f.get("pieza"));
  const p = await db.pieza.findUnique({ where: { id } });
  if (!p) return { error: "La pieza no existe." };
  const v = (k: string) => String(f.get(k) ?? "").trim();
  const textos = {
    INSTAGRAM: v("INSTAGRAM"), FACEBOOK: v("FACEBOOK"), TIKTOK: v("TIKTOK"),
    YOUTUBE: { titulo: v("YT_TITULO").slice(0, 100), descripcion: v("YT_DESC") },
  };
  if (textos.INSTAGRAM.length > 2200 || textos.TIKTOK.length > 2200) return { error: "Instagram y TikTok aceptan hasta 2.200 caracteres." };
  await db.$transaction([
    db.pieza.update({ where: { id }, data: { textos } }),
    db.cambioPieza.create({ data: { piezaId: id, usuarioId: u.id, campo: "Textos de publicación", antes: p.textos ? "(anteriores)" : null, despues: "editados" } }),
  ]);
  revalidatePath(`/pieza/${id}`);
  return { ok: "Textos guardados." };
}

export type InfoTikTok = { creador: CreadorTikTok; auditada: boolean } | { error: string };

/** Cuenta de TikTok conectada y lo que TikTok le permite ahora (creator_info). Se consulta al abrir la sección de la ficha. */
export async function accionCreadorTikTok(piezaId: number): Promise<InfoTikTok> {
  await socioActual();
  const p = await db.pieza.findUnique({ where: { id: Number(piezaId) }, select: { espacioId: true } });
  if (!p) return { error: "La pieza no existe." };
  try {
    return { creador: await ttCreador(p.espacioId), auditada: ttAuditada() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Confirma los datos de TikTok de la pieza (privacidad, interacciones, contenido comercial y aceptación). Sin esto TikTok no se publica. */
export async function accionTikTok(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const id = Number(f.get("pieza"));
  const p = await db.pieza.findUnique({ where: { id } });
  if (!p) return { error: "La pieza no existe." };
  if (!(Array.isArray(p.redes) && p.redes.includes("TIKTOK"))) return { error: "TikTok no es una de las redes de esta pieza." };
  const si = (k: string) => f.get(k) === "on";
  const fotos = !esVideo(p.tipo); // imagen o carrusel: en el modo foto de TikTok solo existe «Permitir comentarios»
  try {
    const creador = await ttCreador(p.espacioId);
    const r = validarFicha({
      privacidad: String(f.get("privacidad") ?? ""), comentarios: si("comentarios"), duo: !fotos && si("duo"), stitch: !fotos && si("stitch"),
      comercial: si("comercial"), marcaPropia: si("marcaPropia"), marcaTerceros: si("marcaTerceros"), acepta: si("acepta"),
    }, creador, { duracionSeg: fotos ? null : p.duracionSeg, auditada: ttAuditada() });
    if (!r.ok) return { error: r.error };
    const tiktok: FichaTikTok = { ...r.datos, aceptado: { fecha: new Date().toISOString(), socioId: u.id, socio: u.name ?? u.email ?? "" } };
    const m = tiktok.marca;
    const resumen = [
      privacidadN(tiktok.privacidad), `comentarios ${tiktok.comentarios ? "sí" : "no"}`, ...(fotos ? [] : [`dúos ${tiktok.duo ? "sí" : "no"}`, `stitch ${tiktok.stitch ? "sí" : "no"}`]),
      m ? `comercial: ${[m.propia && "tu marca", m.terceros && "contenido de marca"].filter(Boolean).join(" y ")}` : "no comercial",
    ].join(" · ");
    await db.$transaction([
      db.pieza.update({ where: { id }, data: { tiktok } }),
      db.cambioPieza.create({ data: { piezaId: id, usuarioId: u.id, campo: "Datos de TikTok", antes: p.tiktok ? "(anteriores)" : null, despues: resumen } }),
    ]);
    revalidatePath(`/pieza/${id}`);
    return { ok: `TikTok confirmado: ${resumen}.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/**
 * Registra el número de WhatsApp de la Bitácora en la API de WhatsApp Cloud (una sola vez).
 * Corrige el error 133010 «Account not registered». Usa WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID de Vercel.
 * El PIN de 6 dígitos queda como verificación en dos pasos del número: guárdalo.
 */
export async function accionRegistrarWhatsApp(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const pin = String(f.get("pin") ?? "").trim();
  if (!/^\d{6}$/.test(pin)) return { error: "El PIN debe tener exactamente 6 dígitos." };
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { error: "Faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID en Vercel." };
  const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/register`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", pin }),
  });
  const j = (await r.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string; code?: number } };
  if (!r.ok || !j.success) return { error: `Meta respondió ${r.status}: ${j.error?.message ?? "sin detalle"}${j.error?.code ? ` (código ${j.error.code})` : ""}` };
  return { ok: "Número registrado en WhatsApp Cloud. Ya pueden salir los avisos." };
}

/**
 * «Volver a publicar en esta red»: anula la publicación registrada (o el intento fallido) para que la
 * publicación automática la vuelva a subir en el siguiente ciclo. Solo se permite si falló o si el enlace
 * registrado no es de una publicación real. La bitácora no borra nada: queda un evento de anulación.
 */
export async function accionRepublicar(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const piezaId = Number(f.get("pieza"));
  const red = String(f.get("red") ?? "") as Red;
  const { estadoEtapa, estadoRed, redesDe } = await import("@/lib/estado");
  const { redN } = await import("@/lib/etapas");
  const p = await db.pieza.findUnique({ where: { id: piezaId }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } } });
  if (!p) return { error: "La pieza no existe." };
  if (!redesDe(p).includes(red)) return { error: "Esa red no es de esta pieza." };
  const fila = await db.publicacionRed.findUnique({ where: { piezaId_red: { piezaId, red } } });
  const st = estadoRed(p, red, fila);
  if (!st.puede) return { error: `No hace falta volver a publicar en ${redN(red)}: ${st.motivo.toLowerCase()}.` };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null;
  await db.$transaction([
    db.evento.create({
      data: {
        piezaId, etapa: "publica", red, usuarioId: u.id, estadoAnterior: estadoEtapa(p, "publica").s, estadoNuevo: "RECHAZADO",
        nota: `Se anula para volver a publicar. Motivo: ${st.motivo}`, origen: "WEB", ip,
      },
    }),
    db.publicacionRed.deleteMany({ where: { piezaId, red } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: `Listo: ${redN(red)} se volverá a publicar en el siguiente ciclo de publicación.` };
}

/**
 * Hora de publicación desde la ficha: un día y horario concretos («guardar»), el «Siguiente hueco libre»
 * o quitar la hora. Cada cambio queda en la bitácora de la pieza.
 */
export async function accionHorario(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const id = Number(f.get("pieza")), que = String(f.get("que") ?? "");
  const p = await db.pieza.findUnique({ where: { id }, include: { espacio: true } });
  if (!p) return { error: "La pieza no existe." };
  if (!ETAPA_FINAL[p.tipo]) return { error: "Solo los episodios largos, los Shorts, las imágenes y los carruseles se publican solos a una hora." };
  const tz = zonaDe(p.espacio);
  const q = { usuarioId: u.id, ip: (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null };
  try {
    let ok: string;
    if (que === "quitar") {
      await fijarHora(id, null, q);
      ok = "Hora quitada.";
    } else if (que === "siguiente") {
      const cuando = await asignarHueco(id, q, { reasignar: true });
      if (!cuando) return { error: "La pieza no existe." };
      if (p.publicarEn && +cuando === +p.publicarEn) return { ok: `Ya tiene el siguiente hueco libre: ${cuandoTexto(cuando, tz)}.` };
      ok = `Se publica: ${cuandoTexto(cuando, tz)}.`;
    } else {
      const elegido = String(f.get("horario") ?? "");
      const hora = elegido === "otra" ? String(f.get("otra") ?? "") : elegido;
      const cuando = instante(String(f.get("dia") ?? ""), hora, tz);
      if (!cuando) return { error: "Elige el día y el horario." };
      // Fuera de los horarios del espacio la publicación automática no corre: hay que confirmarlo en el formulario.
      const fuera = !esHorarioDelEspacio(p.espacio, hora);
      if (fuera && f.get("fuera") !== "1")
        return { error: `A las ${hora} no corre la publicación automática (horarios del espacio: ${horariosDe(p.espacio).join(", ")}). Elige uno de ellos o confirma que la publicas a mano.` };
      await fijarHora(id, cuando, q);
      ok = `Se publica: ${cuandoTexto(cuando, tz)}.`;
      if (fuera) ok += ` Ojo: a esa hora no corre la publicación automática; si no la publicas a mano, saldrá sola el ${cuandoTexto(siguienteHorario(p.espacio, cuando), tz)}.`;
    }
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
