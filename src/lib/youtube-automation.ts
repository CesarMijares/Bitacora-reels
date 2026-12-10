/**
 * Automatización de YouTube — Crónicas del Tiempo.
 *
 * Módulo puro de TypeScript, sin dependencias nuevas y SIN llamadas a la
 * API de YouTube: solo constantes del canal y funciones puras que Bitácora
 * usa para planificar, revisar y registrar la publicación.
 *
 * La publicación hoy es MANUAL por YouTube Studio (decisión de James
 * 2026-12-10: sin Vercel Blob, los videos van en local y se suben por
 * Studio desde el archivo final). Bitácora automatiza la producción
 * (guion, narración, video, montaje y video final por Muse) y el registro
 * de la publicación; la subida a YouTube la hace James en Studio.
 *
 * TODO (Fase 2): publicación por la API de YouTube con OAuth. Para eso
 * haría falta: credenciales OAuth del canal (cliente de Google con el
 * scope youtube.upload), guardar el refresh token cifrado (ver
 * `src/lib/cifrado.ts` y el modelo Credencial), y un endpoint que suba el
 * archivo local con `videos.insert` y programe la publicación. No se
 * implementa aquí: requiere aprobación de James y sus credenciales de
 * Google, y hoy Studio ya cubre la subida.
 */
import { ETAPAS, TIPO_N } from "./etapas";

/** Canal de YouTube de Crónicas del Tiempo. */
export const CANAL_HANDLE = "@crónicas-dtep";
export const CANAL_NOMBRE = "Crónicas del Tiempo | Expedientes Paranormales";
export const CANAL_URL = "https://www.youtube.com/@cr%C3%B3nicas-dtep";
export const CANAL_LEMA = "Hay historias que nunca desaparecen";
export const CANAL_IDIOMA = "es";
export const CANAL_ZONA_HORARIA = "America/Guayaquil";

/** Horas de publicación (America/Guayaquil, CT-CAL-001). */
export const HORARIO_LARGO_DOMINGO = "15:00";
export const HORARIO_DOCUMENTAL_JUEVES = "16:00";
export const HORARIO_SHORT = "17:00";
export const HORARIOS_PUBLICACION = {
  EPISODIO_LARGO: { diaSemana: 0, hora: HORARIO_LARGO_DOMINGO, etiqueta: "Domingo 15:00 Ecuador" },
  SHORT_YT: { diasSemana: [1, 3, 5], hora: HORARIO_SHORT, etiqueta: "Lunes, miércoles y viernes 17:00 Ecuador" },
  DOCUMENTAL: { diaSemana: 4, hora: HORARIO_DOCUMENTAL_JUEVES, etiqueta: "Jueves 16:00 Ecuador" },
} as const;

/** Duraciones objetivo (segundos). */
export const DURACION_LARGO_SEG = 900; // 15 min, objetivo del piloto (12–20 min)
export const DURACION_LARGO_MIN_SEG = 720;
export const DURACION_LARGO_MAX_SEG = 1200;
export const DURACION_SHORT_MIN_SEG = 43;
export const DURACION_SHORT_MAX_SEG = 90;

/** Etiquetas por defecto para los videos de Crónicas. */
export const ETIQUETAS_CRONICAS = [
  "Crónicas del Tiempo",
  "Expedientes Paranormales",
  "historias paranormales",
  "terror",
  "misterio",
  "El Archivista",
  "La Casa del Reloj",
  "relatos de terror",
  "historias de miedo",
];

export type TipoPublicacion = "EPISODIO_LARGO" | "SHORT_YT";

/** Ecuador no tiene horario de verano: UTC-5 fijo todo el año. */
const MS_POR_HORA = 3_600_000;
const OFFSET_ECUADOR_MS = -5 * MS_POR_HORA;

/** Pasa un instante a "reloj de pared" de Ecuador (se usan los getters UTC sobre él). */
function aRelojEcuador(fecha: Date): Date {
  return new Date(fecha.getTime() + OFFSET_ECUADOR_MS);
}
/** Vuelve del "reloj de pared" de Ecuador al instante real. */
function desdeRelojEcuador(reloj: Date): Date {
  return new Date(reloj.getTime() - OFFSET_ECUADOR_MS);
}

function proximoDiaHora(desde: Date, diasSemana: number[], hora: string): Date {
  const [h, m] = hora.split(":").map(Number);
  const reloj = aRelojEcuador(desde);
  for (let d = 0; d <= 7; d++) {
    const candidato = new Date(reloj);
    candidato.setUTCDate(candidato.getUTCDate() + d);
    candidato.setUTCHours(h, m, 0, 0);
    if (diasSemana.includes(candidato.getUTCDay()) && candidato.getTime() > reloj.getTime()) {
      return desdeRelojEcuador(candidato);
    }
  }
  // Inalcanzable: en 8 días siempre hay un día de la semana pedido.
  throw new Error("No se encontró un próximo horario de publicación");
}

/**
 * Próximo horario de publicación para un tipo de pieza, a partir de una fecha.
 * EPISODIO_LARGO: próximo domingo 15:00 Ecuador.
 * SHORT_YT: próximo lunes, miércoles o viernes 17:00 Ecuador.
 */
export function proximoHorarioPublicacion(tipo: TipoPublicacion, desdeFecha: Date): Date {
  if (tipo === "EPISODIO_LARGO") {
    return proximoDiaHora(desdeFecha, [HORARIOS_PUBLICACION.EPISODIO_LARGO.diaSemana], HORARIO_LARGO_DOMINGO);
  }
  return proximoDiaHora(desdeFecha, [...HORARIOS_PUBLICACION.SHORT_YT.diasSemana], HORARIO_SHORT);
}

/** Próximo documental (Línea A): jueves 16:00 Ecuador. */
export function proximoHorarioDocumental(desdeFecha: Date): Date {
  return proximoDiaHora(desdeFecha, [HORARIOS_PUBLICACION.DOCUMENTAL.diaSemana], HORARIO_DOCUMENTAL_JUEVES);
}

/**
 * ¿Es esta fecha/hora un horario de publicación del canal?
 * Compara el día de la semana y la hora en Ecuador (minuto exacto).
 */
export function esHorarioDePublicacion(fecha: Date, tipo: TipoPublicacion): boolean {
  const reloj = aRelojEcuador(fecha);
  const hora = `${String(reloj.getUTCHours()).padStart(2, "0")}:${String(reloj.getUTCMinutes()).padStart(2, "0")}`;
  if (tipo === "EPISODIO_LARGO") {
    return reloj.getUTCDay() === 0 && hora === HORARIO_LARGO_DOMINGO;
  }
  return [1, 3, 5].includes(reloj.getUTCDay()) && hora === HORARIO_SHORT;
}

/**
 * Título de un Short derivado del título del episodio largo.
 * "La Casa del Reloj — La casa que nunca duerme" → "La casa que nunca duerme".
 * Sin " — ", devuelve el título tal cual, recortado a 100 caracteres (límite de YouTube).
 */
export function tituloShortDesdeEpisodio(tituloEpisodio: string, maxLen = 100): string {
  const partes = tituloEpisodio.split(" — ");
  const corto = (partes.length > 1 ? partes[partes.length - 1] : tituloEpisodio).trim();
  return corto.length > maxLen ? `${corto.slice(0, maxLen - 1).trimEnd()}…` : corto;
}

export type ChecklistItem = { clave: string; etiqueta: string; listo: boolean; detalle: string };
export type ChecklistYouTube = { items: ChecklistItem[]; listo: boolean; pendientes: string[] };

/**
 * Checklist de publicación en YouTube para una pieza.
 * Bitácora conoce el título, el tipo y la duración; la descripción, la
 * miniatura y la programación se completan en YouTube Studio, por eso
 * aparecen como pendientes manuales hasta que la etapa «publica» queda
 * registrada como LISTO en Bitácora.
 */
export function checklistPublicacionYouTube(pieza: {
  titulo: string;
  tipo: TipoPublicacion;
  duracionSeg?: number | null;
  publicada?: boolean;
}): ChecklistYouTube {
  const duracionOk =
    pieza.tipo === "EPISODIO_LARGO"
      ? pieza.duracionSeg != null && pieza.duracionSeg >= DURACION_LARGO_MIN_SEG && pieza.duracionSeg <= DURACION_LARGO_MAX_SEG
      : pieza.duracionSeg != null && pieza.duracionSeg >= DURACION_SHORT_MIN_SEG && pieza.duracionSeg <= DURACION_SHORT_MAX_SEG;
  const items: ChecklistItem[] = [
    {
      clave: "titulo",
      etiqueta: "Título",
      listo: pieza.titulo.trim().length > 0 && pieza.titulo.length <= 100,
      detalle: pieza.titulo.length > 100 ? "El título supera los 100 caracteres de YouTube" : "Título dentro del límite",
    },
    {
      clave: "descripcion",
      etiqueta: "Descripción",
      listo: false,
      detalle: "Completar en YouTube Studio: enlace al episodio anterior y a la lista de reproducción",
    },
    {
      clave: "etiquetas",
      etiqueta: "Etiquetas",
      listo: true,
      detalle: `Plantilla lista: ${ETIQUETAS_CRONICAS.slice(0, 4).join(", ")}…`,
    },
    {
      clave: "miniatura",
      etiqueta: "Miniatura",
      listo: false,
      detalle: "Crear en branding: una imagen dominante, título de 3–6 palabras, sin rostro del Archivista",
    },
    {
      clave: "duracion",
      etiqueta: "Duración objetivo",
      listo: duracionOk,
      detalle:
        pieza.tipo === "EPISODIO_LARGO"
          ? `Objetivo 12–20 min (piloto 15 min); registrada: ${pieza.duracionSeg ?? "sin dato"} s`
          : `Objetivo 43–90 s; registrada: ${pieza.duracionSeg ?? "sin dato"} s`,
    },
    { clave: "idioma", etiqueta: "Idioma", listo: true, detalle: "Español (es)" },
    { clave: "ninos", etiqueta: "No es contenido para niños", listo: true, detalle: "Marcar «No, no es contenido creado para niños» en Studio" },
    {
      clave: "programado",
      etiqueta: "Programado en Studio",
      listo: pieza.publicada === true,
      detalle: pieza.publicada
        ? "Publicación registrada en Bitácora"
        : "Subir el video final por YouTube Studio y programar la hora del calendario",
    },
  ];
  const pendientes = items.filter((i) => !i.listo).map((i) => i.etiqueta);
  return { items, listo: pendientes.length === 0, pendientes };
}

/** Lo mínimo de una pieza (y su bitácora) para calcular su estado de automatización. */
export type PiezaParaAutomatizacion = {
  tipo: "EPISODIO_LARGO" | "SHORT_YT" | "IMAGEN" | "CARRUSEL";
  eventos: { etapa: string; estadoNuevo: string }[];
};

export type PasoAutomatizacion = {
  clave: string;
  etiqueta: string;
  estado: "listo" | "en_curso" | "pendiente";
  responsable: "Muse" | "James" | "Studio";
  detalle: string;
};

export type EstadoAutomatizacion = {
  etapaActual: string | null;
  pasos: PasoAutomatizacion[];
  faltan: string[];
  listoParaPublicar: boolean;
  listoParaRegistrar: boolean;
};

function estadoDeEtapa(eventos: PiezaParaAutomatizacion["eventos"], clave: string): "listo" | "en_curso" | "pendiente" {
  let ultimo: string | null = null;
  for (const e of eventos) if (e.etapa === clave) ultimo = e.estadoNuevo;
  if (ultimo === "LISTO") return "listo";
  if (ultimo === "EN_REVISION" || ultimo === "EN_CURSO") return "en_curso";
  return "pendiente";
}

/**
 * Estado de automatización de una pieza: qué pasos de producción ya hizo
 * Muse, qué falta, y si está lista para publicar en Studio y registrarse
 * en Bitácora. La miniatura no es una etapa de Bitácora: siempre aparece
 * como paso manual de James hasta que se registra como pieza IMAGEN.
 */
export function estadoAutomatizacion(pieza: PiezaParaAutomatizacion): EstadoAutomatizacion {
  const etapas = ETAPAS[pieza.tipo];
  const pasos: PasoAutomatizacion[] = etapas
    .filter((et) => et.k !== "publica")
    .map((et) => {
      const estado = estadoDeEtapa(pieza.eventos, et.k);
      return {
        clave: et.k,
        etiqueta: et.n,
        estado,
        responsable: et.grupo === "BOT" ? "Muse" : "James",
        detalle:
          estado === "listo"
            ? `${et.n}: listo`
            : estado === "en_curso"
              ? `${et.n}: en revisión o en curso`
              : `${et.n}: pendiente`,
      } satisfies PasoAutomatizacion;
    });
  // La idea creada en la web empieza aprobada (ver estadoEtapa en estado.ts).
  const tieneIdea = pieza.eventos.some((e) => e.etapa === "idea");
  if (!tieneIdea) {
    const idea = pasos.find((p) => p.clave === "idea");
    if (idea) {
      idea.estado = "listo";
      idea.detalle = "Idea: aprobada al crear la pieza en la web";
    }
  }
  pasos.push({
    clave: "miniatura",
    etiqueta: "Miniatura",
    estado: "pendiente",
    responsable: "James",
    detalle: "Miniatura: crear en branding y subirla en Studio (no es una etapa de Bitácora)",
  });
  pasos.push({
    clave: "publicacion-studio",
    etiqueta: "Publicación en YouTube Studio",
    estado: estadoDeEtapa(pieza.eventos, "publica") === "listo" ? "listo" : "pendiente",
    responsable: "Studio",
    detalle: "Subir el video final por YouTube Studio y programar la hora del calendario",
  });
  pasos.push({
    clave: "registro",
    etiqueta: "Registro en Bitácora",
    estado: estadoDeEtapa(pieza.eventos, "publica") === "listo" ? "listo" : "pendiente",
    responsable: "James",
    detalle: "Registrar en Bitácora el enlace, quién publicó y la fecha/hora real",
  });

  const produccion = pasos.filter((p) => p.clave !== "miniatura" && p.clave !== "publicacion-studio" && p.clave !== "registro");
  const listoParaPublicar = produccion.every((p) => p.estado === "listo");
  const listoParaRegistrar = estadoDeEtapa(pieza.eventos, "publica") === "listo";
  const faltan = pasos.filter((p) => p.estado !== "listo").map((p) => p.etiqueta);
  const etapaActual = pasos.find((p) => p.estado !== "listo")?.etiqueta ?? null;
  return { etapaActual, pasos, faltan, listoParaPublicar, listoParaRegistrar };
}

/** Resumen corto de una pieza para la página Automatizar. */
export function resumenAutomatizacion(pieza: PiezaParaAutomatizacion): string {
  const estado = estadoAutomatizacion(pieza);
  if (estado.listoParaRegistrar) return `Publicado y registrado · ${TIPO_N[pieza.tipo]}`;
  if (estado.listoParaPublicar) return `Listo para publicar en Studio · ${TIPO_N[pieza.tipo]}`;
  return `Falta: ${estado.faltan.join(", ")} · ${TIPO_N[pieza.tipo]}`;
}
