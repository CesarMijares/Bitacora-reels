/**
 * Horarios de publicación. Funciones puras (sin base de datos): se usan en el servidor, en los formularios y en las pruebas.
 * Cada espacio tiene sus horarios ("HH:MM" en su zona horaria) y cada pieza un `publicarEn` exacto en UTC.
 */
import { localAUtc, utcALocal } from "./estado";

export const HORARIOS_BASE = ["12:30", "18:30", "21:00"];
export const ZONA_BASE = "America/Guayaquil";
/** Un horario solo sirve si queda al menos este margen en el futuro. */
export const MARGEN_MIN = 15;

export type EspacioHorario = { horarios: unknown; zonaHoraria?: string | null };

export const esHora = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const esDia = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** Deja la lista de horarios válida, sin repetidos y en orden. */
export const ordenarHorarios = (lista: unknown) => [...new Set(Array.isArray(lista) ? lista.filter(esHora) : [])].sort();
/** Horarios del espacio, en orden. Si no tiene ninguno válido, los de base. */
export function horariosDe(e: Pick<EspacioHorario, "horarios">): string[] {
  const h = ordenarHorarios(e.horarios);
  return h.length ? h : [...HORARIOS_BASE];
}

export function zonaValida(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}
export const zonaDe = (e: Pick<EspacioHorario, "zonaHoraria">) => (zonaValida(e.zonaHoraria) ? e.zonaHoraria : ZONA_BASE);

/** Día ("AAAA-MM-DD") y hora ("HH:MM") de un instante en la zona `tz`. */
export const diaLocal = (d: Date, tz: string) => utcALocal(d, tz).slice(0, 10);
export const horaLocal = (d: Date, tz: string) => utcALocal(d, tz).slice(11, 16);
/** Día y hora escritos en la zona `tz` → instante en UTC. */
export const instante = (dia: string, hora: string, tz: string) => (esDia(dia) && esHora(hora) ? localAUtc(`${dia}T${hora}`, tz) : null);

const sumarDia = (dia: string) => new Date(Date.parse(`${dia}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
const minuto = (d: Date) => Math.floor(+d / 60e3);

/**
 * Siguiente hueco libre de un espacio:
 *  1. Parte del día `desde.dia` (la fecha de publicación de la pieza). Si ese día ya pasó, o no hay, parte de hoy.
 *  2. Toma el primer horario del día que quede al menos 15 minutos después de `desde.ahora` y que no esté en `ocupados`.
 *  3. Si el día está lleno, pasa al siguiente, y así hasta encontrar un hueco.
 * Los días y los horarios se leen en la zona horaria del espacio; el resultado es el instante en UTC.
 */
export function siguienteHueco(espacio: EspacioHorario, desde: { dia?: string | null; ahora: Date }, ocupados: Iterable<Date> = []): Date {
  const tz = zonaDe(espacio), horas = horariosDe(espacio);
  const tomados = new Set([...ocupados].map(minuto));
  const limite = +desde.ahora + MARGEN_MIN * 60e3;
  const hoy = diaLocal(desde.ahora, tz);
  let dia = esDia(desde.dia) && desde.dia > hoy ? desde.dia : hoy;
  // Como mucho hay `tomados.size` horarios ocupados: en esos días más dos siempre aparece un hueco.
  for (let i = 0; i <= tomados.size + 2; i++, dia = sumarDia(dia)) {
    for (const h of horas) {
      const t = instante(dia, h, tz);
      if (t && +t >= limite && !tomados.has(minuto(t))) return t;
    }
  }
  throw new Error("No se encontró un horario libre.");
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "jue 13 nov" en la zona `tz`. */
export function diaTexto(d: Date, tz: string) {
  const dia = new Date(`${diaLocal(d, tz)}T00:00:00Z`);
  return `${DIAS[dia.getUTCDay()]} ${dia.getUTCDate()} ${MESES[dia.getUTCMonth()]}`;
}
/** "jue 13 nov · 18:30" */
export const cuandoTexto = (d: Date, tz: string) => `${diaTexto(d, tz)} · ${horaLocal(d, tz)}`;
/** Nota de la bitácora y línea del WhatsApp: «Se publica el jue 13 nov a las 18:30». */
export const notaPublica = (d: Date, tz: string) => `Se publica el ${diaTexto(d, tz)} a las ${horaLocal(d, tz)}`;

/** Zonas que ofrece el formulario del espacio. */
export const ZONAS: [string, string][] = [
  ["America/Guayaquil", "Ecuador (Guayaquil, Quito)"], ["America/Bogota", "Colombia"], ["America/Lima", "Perú"], ["America/Panama", "Panamá"],
  ["America/Mexico_City", "México (centro)"], ["America/Caracas", "Venezuela"], ["America/La_Paz", "Bolivia"], ["America/Santiago", "Chile"],
  ["America/Argentina/Buenos_Aires", "Argentina"], ["America/New_York", "Estados Unidos (este)"], ["America/Los_Angeles", "Estados Unidos (Pacífico)"],
  ["Europe/Madrid", "España"], ["UTC", "UTC"],
];

/** ¿Esa hora («HH:MM») es uno de los horarios del espacio? Solo en esos horarios corre la publicación automática. */
export const esHorarioDelEspacio = (e: Pick<EspacioHorario, "horarios">, hora: string) => horariosDe(e).includes(hora);

/**
 * Primer horario del espacio igual o posterior a `desde` (sin mirar si está ocupado): es cuando la publicación
 * automática pasaría a sacar una pieza que tiene una hora fuera de los horarios del espacio.
 */
export function siguienteHorario(e: EspacioHorario, desde: Date): Date {
  const tz = zonaDe(e), horas = horariosDe(e);
  let dia = diaLocal(desde, tz);
  for (let i = 0; i < 3; i++, dia = sumarDia(dia)) {
    for (const h of horas) {
      const t = instante(dia, h, tz);
      if (t && +t >= +desde) return t;
    }
  }
  return desde;
}
