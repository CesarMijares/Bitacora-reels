/**
 * Análisis de videos virales: formato del JSON que Claude guarda (lo valida la API) y textos de la pantalla.
 * Sin dependencias de servidor: lo usan también los componentes del navegador.
 */
import { z } from "zod";

export const TIPOS_BLOQUE = ["gancho", "promesa", "contexto", "desarrollo", "regancho", "giro", "cierre", "cta"] as const;
export const BLOQUE_N: Record<(typeof TIPOS_BLOQUE)[number], string> = {
  gancho: "Gancho", promesa: "Promesa", contexto: "Contexto", desarrollo: "Desarrollo", regancho: "Re-gancho", giro: "Giro", cierre: "Cierre", cta: "Llamado",
};

const txt = (max: number) => z.string().trim().min(1).max(max);
const opt = (max: number) => z.string().trim().max(max).optional();

export const AnalisisSchema = z.object({
  resumen: txt(800),
  porque: z.array(txt(300)).min(1).max(5),
  estructura: z.object({
    bloques: z.array(z.object({ tipo: z.enum(TIPOS_BLOQUE), ini: z.number().min(0), fin: z.number().min(0), texto: opt(300) })).min(1).max(30),
    bucle: z.boolean().optional(),
    notas: opt(500),
  }),
  gancho: z.object({ texto: txt(300), tipo: txt(80), visual: txt(300), segundos: z.number().min(0).max(30).optional(), sinSonido: z.boolean().optional() }),
  guion: z.object({
    frases: z.array(z.object({ funcion: txt(40), texto: txt(400) })).min(1).max(60),
    palabrasPorSegundo: z.number().min(0).max(10).optional(),
    tono: opt(80),
  }),
  edicion: z.object({
    planoMedioSeg: z.number().min(0).max(120).optional(),
    cortes: z.number().int().min(0).max(2000).optional(),
    cortesPorMinuto: z.number().min(0).max(600).optional(),
    zooms: z.number().int().min(0).max(500).optional(),
    efectos: opt(300), subtitulos: opt(300), textoPantalla: opt(300), musica: opt(300),
    aprovechable: opt(500), // qué toma el motor de esta edición
  }),
  estilo: z.object({
    paleta: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(6).optional(),
    camara: opt(200), iluminacion: opt(200), tipografia: opt(200),
    estiloMotor: opt(40), // cosmos | papel | maqueta, el más parecido
  }),
  nicho: z.object({ nicho: txt(120), formato: opt(60), emocion: opt(60), accion: opt(80), publico: opt(160) }),
  adaptaciones: z.array(z.object({
    espacioId: z.number().int(),
    encaje: z.enum(["alto", "medio", "bajo"]),
    motivo: opt(300),
    titulo: txt(200),
    gancho: txt(300),
    estructura: txt(800),
    formato: opt(40),
    duracionSeg: z.number().int().min(15).max(180).optional(),
  })).min(1).max(20),
  seToma: z.array(txt(200)).max(10).optional(),
  noSeToma: z.array(txt(200)).max(10).optional(),
});
export type Analisis = z.infer<typeof AnalisisSchema>;

export const ESTADO_VIRAL: Record<string, { n: string; c: string }> = {
  PENDIENTE: { n: "En cola", c: "s-Pendiente" },
  ANALIZANDO: { n: "Analizando", c: "s-En-curso" },
  LISTO: { n: "Analizado", c: "s-Listo" },
  ERROR: { n: "Error", c: "s-Rechazado" },
};

export const ORIGENES = ["TikTok", "Instagram", "YouTube", "Facebook", "Otro"] as const;
/** Tamaño máximo del video que se sube para analizar. */
export const MAX_MB = 200;
