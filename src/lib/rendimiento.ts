/**
 * Horarios según estadísticas · lógica pura (sin base de datos ni red): mediana, comparación de horarios,
 * regla del aviso y prueba de un horario nuevo. La usan la pantalla «Rendimiento», las acciones y las pruebas.
 *
 * Cómo se compara: cada red tiene su escala (un Short no suma como un Reel), así que cada medición se convierte en un
 * índice = sus vistas a 24 h ÷ la mediana de vistas a 24 h de esa red en el espacio. Un horario rinde lo que la mediana
 * de los índices de sus publicaciones (1 = como una publicación típica). Se usa la mediana y no el promedio para que
 * un video viral no distorsione el resultado.
 */
import { esHora } from "./horarios";

export const MIN_MEDIDAS = 8; // publicaciones medidas que necesita un horario para compararse
export const UMBRAL = 0.7; // «rinde menos»: por debajo del 70 % de la mediana de los otros
export const SEMANAS_AVISO = 3; // semanas seguidas por debajo para avisar
export const SEMANAS_PRUEBA = 2;
export const TOLERANCIA_H = 6; // una medición «a 24 h» vale si se tomó hasta 6 h tarde
const DIA = 864e5, SEMANA = 7 * DIA;

export type Medida = { piezaId: number; red: string; horario: string; publicadoEn: Date; corte: number; horas: number; vistas: number | null };

/** Mediana de una lista de números; null si está vacía. */
export function mediana(xs: number[]): number | null {
  if (!xs.length) return null;
  const o = [...xs].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

/** Mediciones que sirven para comparar: las de 24 h, con vistas y tomadas a tiempo. */
export const comparables = (ms: Medida[]) => ms.filter((m) => m.corte === 24 && m.vistas != null && m.horas <= 24 + TOLERANCIA_H);

export type Indice = Medida & { vistas: number; indice: number };
/** Índice de cada medición frente a la mediana de su red (ver arriba). Las redes con mediana 0 no se comparan. */
export function indices(ms: Medida[]): Indice[] {
  const validas = comparables(ms) as (Medida & { vistas: number })[];
  const porRed = new Map<string, number[]>();
  for (const m of validas) porRed.set(m.red, [...(porRed.get(m.red) ?? []), m.vistas]);
  return validas.flatMap((m) => {
    const base = mediana(porRed.get(m.red)!);
    return base ? [{ ...m, indice: m.vistas / base }] : [];
  });
}

const publicaciones = (xs: { piezaId: number }[]) => new Set(xs.map((x) => x.piezaId)).size;
const entre = <T extends { publicadoEn: Date }>(xs: T[], desde: number, hasta: number) => xs.filter((x) => +x.publicadoEn >= desde && +x.publicadoEn < hasta);

export type FilaHorario = {
  horario: string;
  /** Publicaciones (piezas) medidas en este horario. */
  publicaciones: number;
  /** Mediana de vistas a 24 h por red, con cuántas mediciones. */
  porRed: Record<string, { mediana: number; n: number }>;
  /** Rendimiento del horario: 1 = como una publicación típica del espacio. null sin datos. */
  indice: number | null;
  /** Tiene suficientes publicaciones medidas para compararse. */
  comparable: boolean;
  /** Últimas 3 semanas frente a las anteriores: variación en % (null sin datos suficientes). */
  tendencia: number | null;
};

/** Tabla por horario. Incluye los horarios del espacio aunque todavía no tengan mediciones. */
export function tablaHorarios(ms: Medida[], horarios: string[], ahora: Date): FilaHorario[] {
  const idx = indices(ms);
  const todos = [...new Set([...horarios, ...idx.map((m) => m.horario)])].filter(esHora).sort();
  return todos.map((horario) => {
    const mios = idx.filter((m) => m.horario === horario);
    const porRed: FilaHorario["porRed"] = {};
    for (const red of new Set(mios.map((m) => m.red))) {
      const v = mios.filter((m) => m.red === red).map((m) => m.vistas);
      porRed[red] = { mediana: mediana(v)!, n: v.length };
    }
    const corte = +ahora - SEMANAS_AVISO * SEMANA;
    const reciente = mios.filter((m) => +m.publicadoEn >= corte), antes = mios.filter((m) => +m.publicadoEn < corte);
    const a = mediana(antes.map((m) => m.indice)), r = mediana(reciente.map((m) => m.indice));
    return {
      horario, publicaciones: publicaciones(mios), porRed, indice: mediana(mios.map((m) => m.indice)),
      comparable: publicaciones(mios) >= MIN_MEDIDAS,
      tendencia: a && r != null && publicaciones(antes) >= 3 && publicaciones(reciente) >= 3 ? Math.round((r / a - 1) * 100) : null,
    };
  });
}

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * Horario para probar en lugar del flojo: una hora después; si choca con otro horario del espacio (menos de una hora
 * de separación) o se pasa de medianoche, una hora antes. null si ninguno de los dos sirve.
 */
export function proponerHorario(flojo: string, horarios: string[]): string | null {
  const otros = horarios.filter((h) => h !== flojo).map(min);
  for (const d of [60, -60]) {
    const m = min(flojo) + d;
    if (m >= 0 && m < 24 * 60 && otros.every((o) => Math.abs(o - m) >= 60)) return hora(m);
  }
  return null;
}

export type Aviso = { horario: string; propuesto: string | null; /** % que rinde menos que los otros. */ caida: number; texto: string };

/**
 * Regla del aviso: un horario rinde menos del 70 % de la mediana de los otros durante 3 semanas seguidas.
 * Solo entran horarios actuales del espacio con al menos 8 publicaciones medidas, y cada una de las 3 semanas
 * necesita mediciones del horario y de los otros (una semana sin datos no cuenta como «rinde menos»).
 * Si hay más de un horario flojo, avisa del peor.
 */
export function avisoHorario(ms: Medida[], horarios: string[], ahora: Date): Aviso | null {
  const idx = indices(ms);
  const aptos = horarios.filter((h) => publicaciones(idx.filter((m) => m.horario === h)) >= MIN_MEDIDAS);
  if (aptos.length < 2) return null;
  const razon = (h: string, desde: number, hasta: number) => {
    const rango = entre(idx, desde, hasta);
    const mio = mediana(rango.filter((m) => m.horario === h).map((m) => m.indice));
    const resto = mediana(rango.filter((m) => m.horario !== h && aptos.includes(m.horario)).map((m) => m.indice));
    return mio == null || !resto ? null : mio / resto;
  };
  let peor: { h: string; r: number } | null = null;
  for (const h of aptos) {
    const semanas = Array.from({ length: SEMANAS_AVISO }, (_, i) => razon(h, +ahora - (i + 1) * SEMANA, +ahora - i * SEMANA));
    if (!semanas.every((r) => r != null && r < UMBRAL)) continue;
    const r = razon(h, +ahora - SEMANAS_AVISO * SEMANA, +ahora)!;
    if (!peor || r < peor.r) peor = { h, r };
  }
  if (!peor) return null;
  const caida = Math.round((1 - peor.r) * 100), propuesto = proponerHorario(peor.h, horarios);
  return { horario: peor.h, propuesto, caida, texto: `El horario ${peor.h} rinde ${caida} % menos.${propuesto ? ` ¿Probar ${propuesto}?` : ""}` };
}

// ---------- Prueba de un horario ----------
/** Espacio.pruebaHorario: el horario propuesto reemplaza al flojo durante 2 semanas. La inicia y la cierra un socio. */
export type Prueba = { flojo: string; propuesto: string; inicio: string; fin: string; socio: string; socioId: string; caida: number };

export function leerPrueba(json: unknown): Prueba | null {
  const p = json as Partial<Prueba> | null;
  return p && typeof p === "object" && esHora(p.flojo) && esHora(p.propuesto) && !Number.isNaN(Date.parse(p.inicio ?? "")) && !Number.isNaN(Date.parse(p.fin ?? "")) ? (p as Prueba) : null;
}

export const nuevaPrueba = (a: Aviso & { propuesto: string }, socio: { id: string; nombre: string }, ahora: Date): Prueba => ({
  flojo: a.horario, propuesto: a.propuesto, caida: a.caida, socio: socio.nombre, socioId: socio.id,
  inicio: ahora.toISOString(), fin: new Date(+ahora + SEMANAS_PRUEBA * SEMANA).toISOString(),
});

/** Cambia el horario flojo por el propuesto (o al revés) en la lista del espacio, ordenada y sin repetidos. */
export const reemplazarHorario = (horarios: string[], quitar: string, poner: string) => [...new Set(horarios.map((h) => (h === quitar ? poner : h)))].sort();

export type ResultadoPrueba = {
  /** EN_CURSO hasta que pasan las 2 semanas y un día más (para que lleguen las mediciones de 24 h). */
  estado: "EN_CURSO" | "LISTA";
  diasRestantes: number;
  flojo: { indice: number | null; n: number };
  propuesto: { indice: number | null; n: number };
  /** % que el propuesto rinde por encima (o por debajo, negativo) del flojo. null sin datos de los dos. */
  diferencia: number | null;
};

/** Compara el horario propuesto (durante la prueba) con el flojo (las 3 semanas anteriores a la prueba). */
export function resultadoPrueba(p: Prueba, ms: Medida[], ahora: Date): ResultadoPrueba {
  const idx = indices(ms), ini = Date.parse(p.inicio), fin = Date.parse(p.fin);
  const antes = entre(idx, ini - SEMANAS_AVISO * SEMANA, ini).filter((m) => m.horario === p.flojo);
  const durante = entre(idx, ini, fin).filter((m) => m.horario === p.propuesto);
  const a = mediana(antes.map((m) => m.indice)), d = mediana(durante.map((m) => m.indice));
  return {
    estado: +ahora >= fin + DIA ? "LISTA" : "EN_CURSO",
    diasRestantes: Math.max(0, Math.ceil((fin - +ahora) / DIA)),
    flojo: { indice: a, n: publicaciones(antes) }, propuesto: { indice: d, n: publicaciones(durante) },
    diferencia: a && d != null ? Math.round((d / a - 1) * 100) : null,
  };
}

// ---------- Cuándo medir ----------
export const CORTES = [24, 72] as const;
/** Se mide desde una hora antes del corte: la llamada del mismo horario del día siguiente llega unos minutos antes de las 24 h. */
export const ADELANTO_H = 1;
/** Si no se pudo medir en este margen después del corte (la red falló, nadie llamó), ese corte se queda sin medición. */
export const VENTANA_H = 36;

/** Cortes (24 h, 72 h) que toca medir ahora para una publicación y que todavía no tienen métrica. */
export const cortesPendientes = (publicadoEn: Date, hechos: number[], ahora: Date) => {
  const h = (+ahora - +publicadoEn) / 36e5;
  return CORTES.filter((c) => h >= c - ADELANTO_H && h < c + VENTANA_H && !hechos.includes(c));
};
