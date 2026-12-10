import type { Estado, Red } from "@prisma/client";
import { ETAPAS, SIN_ENLACE, esEntregable, redN, type EtapaDef } from "./etapas";
import { actual, estadoEtapa, publicadas, type PiezaMin } from "./estado";

/**
 * Reglas para mover una pieza entre las columnas del «Flujo de producción».
 * Es la única fuente de la regla: la usa el tablero en el navegador (para resaltar columnas y abrir el
 * diálogo correcto) y el servidor (POST /api/piezas/:id/mover), que la vuelve a evaluar con datos frescos.
 * No toca la base de datos ni nada del servidor.
 */

/** Columnas del flujo: agrupan las etapas equivalentes de cada tipo de pieza. */
export const COLUMNAS = [
  { n: "Idea", k: ["idea"] },
  { n: "Guion", k: ["guion", "texto"] },
  { n: "Narración · Diseño", k: ["narracion", "diseno"] },
  { n: "Video final · Revisión", k: ["video", "montaje", "final", "revision"] },
  { n: "Publicación", k: ["publica"] },
];
export type Columna = (typeof COLUMNAS)[number];

/** Etapa de un tipo de pieza que cae en una columna. */
export const etapaEnColumna = (tipo: PiezaMin["tipo"], col: Columna): EtapaDef | undefined =>
  ETAPAS[tipo].find((e) => col.k.includes(e.k));

/** Etapas que no pasan por la aprobación de James: en Crónicas, ninguna. Muse deja todo En revisión. */
const SIN_APROBACION: string[] = [];

/** Lo que el tablero sabe de la publicación automática de cada red (tabla PublicacionRed). */
export type PiezaFlujo = PiezaMin & { publicaciones?: { red: Red; estado: string }[] };

export type TipoMovimiento = "avanzar" | "aprobar_y_avanzar" | "retroceder" | "bloqueado";
export type Movimiento = {
  permitido: boolean;
  tipo: TipoMovimiento;
  /** Si está bloqueado, por qué. Si no, qué va a pasar al soltar. */
  motivo: string;
  /** Etapa donde está la pieza y etapa de destino (claves de etapas.ts). */
  desde: string | null;
  hacia: string | null;
};

export type OpcionesMovimiento = {
  /** Etapa donde el socio veía la tarjeta al arrastrarla. Si la pieza ya no está ahí, alguien la cambió. */
  desde?: string;
  /** Socio que mueve: quien mandó una etapa a revisión no la puede aprobar. */
  usuarioId?: string;
};

// Género y número del nombre de cada etapa, para que los motivos se lean bien.
const FEMENINAS = ["idea", "narracion", "revision", "publica"];
const PLURALES = ["Textos"];
const fem = (et: EtapaDef) => FEMENINAS.includes(et.k);
const plural = (et: EtapaDef) => PLURALES.includes(et.n);
/** Terminación: rechazad«o», rechazad«a», rechazad«os». */
const fin = (et: EtapaDef) => (plural(et) ? "os" : fem(et) ? "a" : "o");
/** «el guion», «la idea», «la narración», «los textos». */
export const conArticulo = (et: EtapaDef) => `${plural(et) ? "los" : fem(et) ? "la" : "el"} ${et.n.charAt(0).toLowerCase()}${et.n.slice(1)}`;
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const enLista = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** Por qué una etapa que no está Lista ni En revisión todavía no puede pasar a la siguiente. */
function motivoSinTerminar(et: EtapaDef, s: Estado): string {
  if (SIN_APROBACION.includes(et.k)) return `${mayus(conArticulo(et))} todavía no está generada`;
  if (s === "RECHAZADO") return `${mayus(conArticulo(et))} ${plural(et) ? "fueron" : "fue"} rechazad${fin(et)}: hay que corregirl${fin(et)}`;
  if (s === "EN_CURSO") return et.grupo === "BOT" ? `Muse está trabajando en ${conArticulo(et)}` : `Todavía se está trabajando en ${conArticulo(et)}`;
  return `Falta entregar ${conArticulo(et)}`;
}

export function evaluarMovimiento(p: PiezaFlujo, etapaDestino: string, opc: OpcionesMovimiento = {}): Movimiento {
  const etapas = ETAPAS[p.tipo];
  const cur = actual(p);
  const iD = etapas.findIndex((e) => e.k === etapaDestino);
  const bloqueado = (motivo: string, desde: string | null = cur?.et.k ?? null): Movimiento =>
    ({ permitido: false, tipo: "bloqueado", motivo, desde, hacia: iD < 0 ? null : etapaDestino });

  if (iD < 0) return bloqueado("Esta pieza no pasa por esa etapa");
  const destino = etapas[iD];
  const redesPublicadas = (Object.keys(publicadas(p)) as Red[]).map(redN);
  if (!cur) return bloqueado(`Ya está publicada en ${enLista(redesPublicadas) || "todas sus redes"}`);
  const iA = etapas.indexOf(cur.et);

  // El socio la arrastró desde una columna donde ya no está: otro socio (o Muse) la cambió mientras tanto.
  if (opc.desde && opc.desde !== cur.et.k) {
    const iV = etapas.findIndex((e) => e.k === opc.desde);
    // Único caso válido: la etapa que veía ya quedó Lista y la soltó en la siguiente. La pieza ya avanzó.
    if (iV >= 0 && iV < iA && iD === iV + 1)
      return { permitido: true, tipo: "avanzar", motivo: `${mayus(conArticulo(etapas[iV]))} ya ${plural(etapas[iV]) ? "están" : "está"} list${fin(etapas[iV])}: pasa a ${destino.n}`, desde: opc.desde, hacia: etapaDestino };
    return bloqueado(`La pieza cambió mientras la movías: ahora está en ${cur.et.n}`);
  }

  if (iD === iA) return bloqueado(`Ya está en ${destino.n}`);

  // Hacia atrás: funciona como un rechazo de la etapa de destino, con nota obligatoria.
  if (iD < iA) {
    // También cuenta lo que la publicación automática ya subió aunque todavía no esté el enlace en la bitácora.
    const subidas = (p.publicaciones ?? []).filter((x) => x.estado === "PUBLICADO").map((x) => redN(x.red));
    const yaSalio = [...new Set([...redesPublicadas, ...subidas])];
    if (yaSalio.length) return bloqueado(`Ya está publicada en ${enLista(yaSalio)}`);
    const enProceso = (p.publicaciones ?? []).filter((x) => x.estado === "PROCESANDO").map((x) => redN(x.red));
    if (enProceso.length) return bloqueado(`Se está publicando en ${enLista(enProceso)}: espera a que termine`);
    return { permitido: true, tipo: "retroceder", motivo: `Devolver a ${destino.n} con una nota`, desde: cur.et.k, hacia: etapaDestino };
  }

  // Hacia adelante: una etapa a la vez y solo con la etapa actual aprobada (o Lista).
  // (Desde Publicación no hay etapa siguiente: la publicación la hace la app sola en su horario.)
  if (iD > iA + 1) return bloqueado(`Solo se avanza una etapa a la vez: primero ${etapas[iA + 1].n}`);
  // La etapa actual nunca está Lista (cuando queda Lista, la pieza ya está en la siguiente): se aprueba o no pasa.
  if (cur.s !== "EN_REVISION" || SIN_APROBACION.includes(cur.et.k)) return bloqueado(motivoSinTerminar(cur.et, cur.s));
  // Crónicas, 2026-12-10, decisión de James: si él lo crea, él lo aprueba.
  // La vieja regla que impedía aprobar lo que uno mismo mandó a revisión
  // se elimina: James es el único aprobador y Leonard/Oswaldo ya no figuran.
  const entregable = [...p.eventos].reverse().find((e) => e.etapa === cur.et.k && e.enlace)?.enlace ?? "";
  if (!SIN_ENLACE.includes(cur.et.k) && !esEntregable(entregable))
    return bloqueado(`Falta el enlace del entregable: aprueba ${conArticulo(cur.et)} desde la ficha`);
  return { permitido: true, tipo: "aprobar_y_avanzar", motivo: `Aprobar ${conArticulo(cur.et)} y pasar a ${destino.n}`, desde: cur.et.k, hacia: etapaDestino };
}
