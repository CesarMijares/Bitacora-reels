/** Opciones y textos de los espacios. Sin dependencias de servidor: se usa también en formularios del navegador. */

/** Supuesto: renders que la PC del motor termina por noche. Se ajusta cuando lo midamos. */
export const CAPACIDAD_MOTOR = 4;
export const HASHTAGS_BASE = "#ciencia #datoscuriosos #curiosidades #reels";

export const ESTILOS = [
  { k: "cosmos", n: "Cosmos 3D", d: "Fondo espacial, luces de neón y objetos flotantes." },
  { k: "papel", n: "Papel y gráficos", d: "Fondo claro, gráficos 3D que crecen y cifras grandes." },
  { k: "maqueta", n: "Maqueta histórica", d: "Dioramas de época, tonos tierra y mapas en relieve." },
] as const;
export const IDIOMAS = ["Español latino", "Español de España", "Inglés"] as const;
export const TONOS = ["Curioso", "Cercano y práctico", "Serio y riguroso", "Divertido"] as const;
export const MUSICAS = ["Asombro", "Documental", "Tecnología suave", "Épica"] as const;
export const VIDEO_LARGO = [["semanal", "1 por semana"], ["quincenal", "Cada 2 semanas"], ["no", "No"]] as const;
export const FORMATOS_ESPACIO = ["Dato curioso", "Mito", "Escala", "Errores comunes", "Miniserie", "Cliente"] as const;

/** Lista para que YouTube no vea el canal como contenido repetitivo o sin aporte humano. */
export const CHECKLIST = [
  { k: "revision", t: "Guion revisado por una persona", d: "Cada guion pasa por la bandeja con cambios reales, no solo un clic." },
  { k: "fuentes", t: "Datos verificados con fuente", d: "Las cifras se comprueban antes de la voz y la fuente va en la descripción." },
  { k: "variedad", t: "Formatos variados", d: "No repetir la misma plantilla todos los días: mitos, escalas, miniseries." },
  { k: "voz", t: "Voz propia del canal", d: "Misma voz y tono en todo el espacio." },
  { k: "comunidad", t: "Interacción humana", d: "Responder comentarios y fijar uno propio en cada video." },
  { k: "sintetico", t: "Divulgar contenido sintético", d: "Marcar «contenido alterado o sintético» al subir cuando aplique." },
] as const;

export const claveYoutube = (espacioId: number) => `youtube:${espacioId}`;
export const claveTiktok = (espacioId: number) => `tiktok:${espacioId}`;
export const siglas = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "E";
export const formatosDe = (e: { formatos: unknown }) => (Array.isArray(e.formatos) ? (e.formatos as string[]) : []);
export const checklistDe = (e: { checklist: unknown }) =>
  (e.checklist && typeof e.checklist === "object" ? e.checklist : {}) as Record<string, boolean>;

/** Valores del formulario de un espacio. */
export type ValoresEspacio = {
  id?: number; nombre: string; nicho: string; publico: string; promesa: string; idioma: string; tono: string; estilo: string;
  voz: string; musica: string; formatos: string[]; fuentes: string; hashtags: string; reelsPorDia: number; videoLargo: string; activo: boolean;
  horarios: string[]; zonaHoraria: string;
};

export const VACIO: ValoresEspacio = {
  nombre: "", nicho: "", publico: "", promesa: "", idioma: "Español latino", tono: "Curioso", estilo: "cosmos", voz: "", musica: "Asombro",
  formatos: ["Dato curioso", "Mito", "Escala"], fuentes: "", hashtags: "", reelsPorDia: 1, videoLargo: "no", activo: true,
  horarios: ["12:30", "18:30", "21:00"], zonaHoraria: "America/Guayaquil",
};

/** Red en pausa en un espacio (por ejemplo, una cuenta inhabilitada): no se publica en ella. */
export type RedPausada = { motivo: string; desde: string; por: string };
export const pausadasDe = (e: { redesPausadas?: unknown }) =>
  (e.redesPausadas && typeof e.redesPausadas === "object" && !Array.isArray(e.redesPausadas) ? e.redesPausadas : {}) as Record<string, RedPausada>;
export const estaPausada = (e: { redesPausadas?: unknown }, red: string) => !!pausadasDe(e)[red];
