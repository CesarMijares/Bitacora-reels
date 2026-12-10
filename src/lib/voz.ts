import { put } from "@vercel/blob";
import type { Prisma, TipoPieza } from "@prisma/client";
import { db } from "./db";
import { generarVoz } from "./elevenlabs";
import { estadoEtapa } from "./estado";
import { ETAPAS } from "./etapas";
import { registrarAvance } from "./registrar";
import { archivosGuion, esUrlBlob, VOZ_VENCE_MS } from "./render-cola";
import { botUser } from "./socios";

/** Solo los tipos con etapa «voz» (legado Reels 3D) usan la voz automática de ElevenLabs. */
const tieneVoz = (tipo: TipoPieza) => ETAPAS[tipo]?.some((e) => e.k === "voz") ?? false;

const cargar = (id: number) =>
  db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, espacio: true } });

const datosRender = (r: Prisma.JsonValue | null) => (r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {});

/**
 * Genera la voz de una pieza con etapa «voz» (legado Reels 3D) con el guion aprobado: llama a ElevenLabs,
 * guarda MP3 y alineación en Blob y registra «Voz» Lista. La nota lleva la alineación y el guion,
 * para que el trabajador de render los encuentre.
 * `texto` viene de Muse (POST /api/voz) o, si falta, del texto_elevenlabs.txt del guion aprobado.
 * En Crónicas no se usa: la narración la genera Muse en la etapa «Narración» (ver skill Crónicas + Bitácora).
 */
export async function producirVoz(piezaId: number, opc: { texto?: string; origen?: "API" | "WEB"; ip?: string } = {}) {
  const p = await cargar(piezaId);
  if (!p) throw new Error("La pieza no existe.");
  if (!tieneVoz(p.tipo)) throw new Error("La voz automática (ElevenLabs) es del flujo antiguo de Reels 3D; en Crónicas la narración la genera Muse en la etapa «Narración».");
  if (estadoEtapa(p, "guion").s !== "LISTO") throw new Error("El guion todavía no está aprobado por un socio.");
  if (estadoEtapa(p, "voz").s === "LISTO" && !opc.texto) throw new Error("La voz ya está lista.");

  const arch = archivosGuion(p);
  let texto = opc.texto;
  if (!texto) {
    if (!arch.texto) throw new Error("El guion aprobado no trae texto_elevenlabs.txt en su nota («Archivos: … texto=<url>»).");
    const r = await fetch(arch.texto);
    if (!r.ok) throw new Error(`No pude leer texto_elevenlabs.txt (${r.status}).`);
    texto = (await r.text()).trim();
    if (texto.length < 20) throw new Error("texto_elevenlabs.txt está vacío.");
  }

  // Candado: si otra llamada pidió esta voz hace menos de 10 minutos, no se paga dos veces a ElevenLabs.
  const ahora = new Date();
  const tomado = await db.pieza.updateMany({
    where: { id: p.id, OR: [{ vozPedida: null }, { vozPedida: { lt: new Date(+ahora - VOZ_VENCE_MS) } }] },
    data: { vozPedida: ahora },
  });
  if (!tomado.count) throw new Error("Ya se está generando la voz de esta pieza.");

  try {
    const v = await generarVoz(texto, p.espacio.voz);
    const base = `piezas/${p.id}/voz`;
    const audio = await put(`${base}.mp3`, v.mp3, { access: "public", contentType: "audio/mpeg", addRandomSuffix: true });
    const alin = await put(`${base}.json`, JSON.stringify(v.alineacion), { access: "public", contentType: "application/json", addRandomSuffix: true });
    const guion = arch.guion && esUrlBlob(arch.guion) ? ` guion=${arch.guion}` : "";
    const bot = await botUser();
    const r = await registrarAvance(bot, {
      piezaId: p.id, etapa: "voz", estado: "LISTO", enlace: audio.url,
      nota: `Voz generada por API (${v.modelo}), ${v.duracion.toFixed(1)} s. Archivos: alineacion=${alin.url}${guion}`,
    }, opc.origen ?? "API", opc.ip, { avisar: false });
    const resto = { ...datosRender(p.render) };
    delete resto.vozError; delete resto.vozErrorEn;
    await db.pieza.update({ where: { id: p.id }, data: { render: resto as Prisma.InputJsonValue } });
    return { audio: audio.url, alineacion: alin.url, duracion: v.duracion, mensaje: r.mensaje };
  } catch (e) {
    const error = (e as Error).message.slice(0, 400);
    await db.pieza.update({
      where: { id: p.id },
      data: { vozPedida: null, render: { ...datosRender(p.render), vozError: error, vozErrorEn: new Date().toISOString() } },
    }).catch(() => null);
    throw e;
  }
}

/** ElevenLabs sin crédito (o sin cupo): no tiene sentido seguir pidiendo voces en la misma vuelta. */
export const sinCredito = (msg: string) => /\b(401|402|429)\b|quota|credit|limit/i.test(msg);

/**
 * Voces pendientes: piezas con etapa «voz» (legado Reels 3D) con el guion aprobado y sin voz, por fecha de publicación.
 * La llaman el trabajador de render y la tarea diaria; también recupera las que fallaron al aprobar.
 * Se detiene al primer error de crédito de ElevenLabs.
 * En Crónicas ningún tipo tiene etapa «voz»: la cola queda vacía.
 */
export async function vocesPendientes(max = 3) {
  const piezas = await db.pieza.findMany({
    where: { tipo: { in: ["EPISODIO_LARGO", "SHORT_YT", "IMAGEN", "CARRUSEL"] } },
    include: { eventos: { orderBy: { createdAt: "asc" } } },
    orderBy: { fechaPublicacion: "asc" },
  });
  const cola = piezas.filter((p) => tieneVoz(p.tipo) && estadoEtapa(p, "guion").s === "LISTO" && estadoEtapa(p, "voz").s !== "LISTO" && archivosGuion(p).texto);
  const hechas: { id: number; duracion: number }[] = [], errores: { id: number; error: string }[] = [];
  let corte = "";
  for (const p of cola.slice(0, max)) {
    try {
      const r = await producirVoz(p.id);
      hechas.push({ id: p.id, duracion: r.duracion });
    } catch (e) {
      const error = (e as Error).message;
      errores.push({ id: p.id, error });
      if (sinCredito(error)) { corte = "ElevenLabs sin crédito o sin cupo: se detuvo la cola de voces."; break; }
    }
  }
  return { hechas, errores, pendientes: Math.max(0, cola.length - hechas.length), corte };
}
