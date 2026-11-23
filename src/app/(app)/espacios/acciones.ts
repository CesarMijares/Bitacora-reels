"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { socioActual } from "@/lib/sesion";
import { COOKIE_ESPACIO } from "@/lib/espacios";
import { CHECKLIST, FORMATOS_ESPACIO, IDIOMAS, ESTILOS, checklistDe, pausadasDe } from "@/lib/espacios-datos";
import { publicadas, redesDe } from "@/lib/estado";
import { redN } from "@/lib/etapas";
import type { Red } from "@prisma/client";
import { listarPaginas } from "@/lib/publicar/meta";
import { esHora, ordenarHorarios, zonaValida } from "@/lib/horarios";
import { ttDesconectar } from "@/lib/publicar/tiktok";
import type { Res } from "@/app/(app)/acciones";

const ruta = (v: unknown) => { const s = String(v ?? "/"); return s.startsWith("/") && !s.startsWith("//") ? s : "/"; };

/** Cambia el espacio de trabajo (selector de la barra lateral o «Trabajar aquí»). */
export async function accionCambiarEspacio(f: FormData) {
  await socioActual();
  const e = await db.espacio.findUnique({ where: { id: Number(f.get("id")) } });
  if (e?.activo) (await cookies()).set(COOKIE_ESPACIO, String(e.id), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect(ruta(f.get("volver")));
}

const Datos = z.object({
  id: z.coerce.number().int().positive().optional(),
  nombre: z.string().trim().min(3, "Escribe el nombre del espacio (mínimo 3 letras).").max(80, "El nombre no puede pasar de 80 caracteres."),
  nicho: z.string().trim().min(3, "Describe el nicho.").max(160, "El nicho no puede pasar de 160 caracteres."),
  publico: z.string().trim().max(200, "El público no puede pasar de 200 caracteres."),
  promesa: z.string().trim().max(300, "La promesa no puede pasar de 300 caracteres."),
  idioma: z.enum(IDIOMAS),
  tono: z.string().trim().max(60),
  estilo: z.enum(ESTILOS.map((x) => x.k) as [string, ...string[]]),
  voz: z.string().trim().max(80).regex(/^[A-Za-z0-9]*$/, "El ID de voz de ElevenLabs solo lleva letras y números."),
  musica: z.string().trim().max(60),
  formatos: z.array(z.enum(FORMATOS_ESPACIO)).min(1, "Elige al menos un formato."),
  fuentes: z.string().trim().max(3000, "Las fuentes no pueden pasar de 3.000 caracteres."),
  hashtags: z.string().trim().max(300, "Los hashtags no pueden pasar de 300 caracteres."),
  reelsPorDia: z.coerce.number().int().min(1).max(3),
  videoLargo: z.enum(["semanal", "quincenal", "no"]),
  activo: z.boolean(),
  horarios: z.array(z.string().refine(esHora, "Cada horario va como HH:MM, por ejemplo 18:30.")).min(1, "Agrega al menos un horario de publicación.").max(12, "Como mucho 12 horarios por día."),
  zonaHoraria: z.string().refine(zonaValida, "Elige una zona horaria válida."),
});

const slugDe = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 34) || "espacio";

/** Crea o actualiza un espacio. Al crearlo, pasa a ser el espacio de trabajo y se abre su configuración. */
export async function accionGuardarEspacio(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const s = (k: string) => String(f.get(k) ?? "");
  const r = Datos.safeParse({
    id: f.get("id") || undefined, nombre: s("nombre"), nicho: s("nicho"), publico: s("publico"), promesa: s("promesa"),
    idioma: s("idioma"), tono: s("tono"), estilo: s("estilo"), voz: s("voz"), musica: s("musica"), formatos: f.getAll("formatos"),
    fuentes: s("fuentes"), hashtags: s("hashtags"), reelsPorDia: s("reelsPorDia"), videoLargo: s("videoLargo"),
    activo: f.get("id") ? f.get("activo") === "on" : true,
    horarios: f.getAll("horarios").map(String).filter(Boolean), zonaHoraria: s("zonaHoraria"),
  });
  if (!r.success) return { error: r.error.issues[0].message };
  const { id, ...d } = { ...r.data, horarios: ordenarHorarios(r.data.horarios) };
  const repetido = await db.espacio.findFirst({ where: { nombre: d.nombre, ...(id ? { id: { not: id } } : {}) } });
  if (repetido) return { error: `Ya existe un espacio llamado «${d.nombre}».` };

  if (id) {
    const actual = await db.espacio.findUnique({ where: { id } });
    if (!actual) return { error: "El espacio no existe." };
    if (actual.activo && !d.activo && (await db.espacio.count({ where: { activo: true } })) <= 1) return { error: "Debe quedar al menos un espacio activo." };
    await db.espacio.update({ where: { id }, data: d });
    revalidatePath("/", "layout");
    return { ok: d.activo ? "Cambios guardados." : "Espacio archivado: ya no aparece en el selector ni produce piezas." };
  }

  let slug = slugDe(d.nombre);
  for (let i = 2; await db.espacio.findUnique({ where: { slug } }); i++) slug = `${slugDe(d.nombre)}-${i}`;
  const e = await db.espacio.create({ data: { ...d, slug } });
  (await cookies()).set(COOKIE_ESPACIO, String(e.id), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect(`/espacios/${e.id}?nuevo=1`);
}

/** Elige la página de Facebook del espacio (la cuenta de Instagram vinculada viene con ella). */
export async function accionPaginaFacebook(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const id = Number(f.get("id")), pageId = String(f.get("pageId") ?? "");
  const e = await db.espacio.findUnique({ where: { id } });
  if (!e) return { error: "El espacio no existe." };
  if (pageId) {
    const paginas = await listarPaginas().catch((x) => x as Error);
    if (paginas instanceof Error) return { error: paginas.message };
    const p = paginas.find((x) => x.id === pageId);
    if (!p) return { error: "bitacora-bot no administra esa página. Asígnala en el portafolio de Meta con control total." };
    const otro = await db.espacio.findFirst({ where: { fbPageId: pageId, id: { not: id } } });
    if (otro) return { error: `Esa página ya está en «${otro.nombre}».` };
    await db.espacio.update({ where: { id }, data: { fbPageId: pageId } });
    revalidatePath("/", "layout");
    return { ok: `Página «${p.nombre}» conectada${p.ig ? ` con Instagram @${p.ig}` : " (sin Instagram vinculado)"}.` };
  }
  await db.espacio.update({ where: { id }, data: { fbPageId: null } });
  revalidatePath("/", "layout");
  return { ok: "Página quitada del espacio." };
}

/** Desconecta la cuenta de TikTok del espacio: revoca el permiso en TikTok y borra los tokens guardados. */
export async function accionDesconectarTikTok(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const id = Number(f.get("id"));
  if (!(await db.espacio.findUnique({ where: { id } }))) return { error: "El espacio no existe." };
  await ttDesconectar(id);
  revalidatePath("/", "layout");
  return { ok: "TikTok desconectado: se revocó el permiso y se borraron los tokens." };
}

/** Marca o desmarca un punto de la revisión de contenido auténtico. */
export async function accionChecklist(f: FormData) {
  await socioActual();
  const id = Number(f.get("id")), k = String(f.get("k") ?? "");
  const e = await db.espacio.findUnique({ where: { id } });
  if (!e || !CHECKLIST.some((c) => c.k === k)) return;
  const c = checklistDe(e);
  await db.espacio.update({ where: { id }, data: { checklist: { ...c, [k]: !c[k] } } });
  revalidatePath("/monetizacion");
}

const REDES_PAUSABLES: Red[] = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "TIKTOK", "LINKEDIN"];

/**
 * Pone en pausa una red del espacio (por ejemplo, una cuenta inhabilitada) o la reactiva.
 * Al pausar, la quita de las piezas del espacio que todavía no se publicaron en ella (queda en el historial de
 * cambios de cada pieza) y la publicación automática deja de usarla. Al reactivar no se vuelve a agregar sola.
 */
export async function accionPausarRed(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const id = Number(f.get("id")), red = String(f.get("red") ?? "") as Red, que = String(f.get("que") ?? "pausar");
  if (!REDES_PAUSABLES.includes(red)) return { error: "Elige una red." };
  const e = await db.espacio.findUnique({ where: { id } });
  if (!e) return { error: "El espacio no existe." };
  const pausadas = pausadasDe(e), nombre = redN(red);

  if (que === "reactivar") {
    if (!pausadas[red]) return { error: `${nombre} no está en pausa.` };
    const resto = Object.fromEntries(Object.entries(pausadas).filter(([k]) => k !== red));
    await db.espacio.update({ where: { id }, data: { redesPausadas: resto } });
    revalidatePath("/", "layout");
    return { ok: `${nombre} reactivada. Las piezas nuevas ya pueden usarla; a las que ya existen agrégala desde su ficha (Editar) si quieres publicarlas ahí.` };
  }

  const motivo = String(f.get("motivo") ?? "").trim().slice(0, 300);
  if (motivo.length < 5) return { error: "Escribe el motivo, por ejemplo «Cuenta inhabilitada por Meta»." };
  if (pausadas[red]) return { error: `${nombre} ya está en pausa.` };
  const ps = await db.pieza.findMany({ where: { espacioId: id }, include: { eventos: { include: { usuario: true } } } });
  const txt = (v: string[]) => [...v].sort().join(", ");
  const pendiente = (p: (typeof ps)[number]) => redesDe(p).includes(red) && !publicadas(p)[red];
  const cambios = ps.filter((p) => pendiente(p) && redesDe(p).length > 1).map((p) => {
    const antes = redesDe(p), despues = antes.filter((r) => r !== red);
    return { p, despues, antes: txt(antes), texto: txt(despues) };
  });
  const solas = ps.filter((p) => pendiente(p) && redesDe(p).length === 1).length;
  await db.$transaction([
    db.espacio.update({ where: { id }, data: { redesPausadas: { ...pausadas, [red]: { motivo, desde: new Date().toISOString(), por: u.name ?? u.email ?? "socio" } } } }),
    ...cambios.map((c) => db.pieza.update({ where: { id: c.p.id }, data: { redes: c.despues } })),
    ...(cambios.length ? [db.cambioPieza.createMany({ data: cambios.map((c) => ({ piezaId: c.p.id, usuarioId: u.id, campo: "Redes", antes: c.antes, despues: `${c.texto} (${nombre} en pausa: ${motivo})` })) })] : []),
  ]);
  revalidatePath("/", "layout");
  return { ok: `${nombre} en pausa: se quitó de ${cambios.length} pieza${cambios.length === 1 ? "" : "s"} sin publicar en esa red.${solas ? ` ${solas} pieza${solas === 1 ? "" : "s"} solo tenía${solas === 1 ? "" : "n"} ${nombre}: cámbiale${solas === 1 ? "" : "s"} la red desde la ficha.` : ""}` };
}
