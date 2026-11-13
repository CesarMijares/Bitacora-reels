import type { Estado, Evento, Pieza, Red, User } from "@prisma/client";
import { ETAPAS, type EtapaDef, type Grupo } from "./etapas";

export type EventoU = Evento & { usuario: User };
export type PiezaE = Pieza & { eventos: EventoU[] };

/**
 * Lo mínimo de una pieza para calcular su estado. Lo usa también el tablero en el navegador, que recibe
 * las piezas sin los datos privados de la bitácora (IP, teléfonos).
 */
export type EvMin = Pick<Evento, "id" | "etapa" | "red" | "estadoNuevo" | "createdAt" | "enlace" | "usuarioId">;
export type PiezaMin<E extends EvMin = EvMin> = Pick<Pieza, "tipo" | "redes"> & { eventos: E[] };

export const redesDe = (p: Pick<Pieza, "redes">): Red[] => (Array.isArray(p.redes) ? (p.redes as Red[]) : []);
const asc = <E extends EvMin>(p: { eventos: E[] }) => [...p.eventos].sort((a, b) => +a.createdAt - +b.createdAt);

/** Un evento «publica» con estado Rechazado anula la publicación registrada en esa red (para volver a publicar). */
const esAnulacion = (e: EvMin) => e.etapa === "publica" && !!e.red && e.estadoNuevo === "RECHAZADO";

/** Primera publicación vigente en cada red (las anuladas no cuentan). */
export function publicadas<E extends EvMin>(p: PiezaMin<E>): Partial<Record<Red, E>> {
  const m: Partial<Record<Red, E>> = {};
  for (const e of asc(p)) {
    if (esAnulacion(e)) delete m[e.red!];
    else if (e.etapa === "publica" && e.red && e.estadoNuevo === "LISTO" && !m[e.red]) m[e.red] = e;
  }
  return m;
}

/** Publicación vigente en cada red: la original (quién y cuándo) más las correcciones posteriores (enlace u hora). */
export type PubInfo = { orig: EventoU; ultimo: EventoU; enlace: string; cuando: Date; correcciones: EventoU[] };
export function pubInfo(p: PiezaE): Partial<Record<Red, PubInfo>> {
  const m: Partial<Record<Red, PubInfo>> = {};
  for (const e of asc(p)) {
    if (esAnulacion(e)) { delete m[e.red!]; continue; }
    if (e.etapa !== "publica" || !e.red || e.estadoNuevo !== "LISTO") continue;
    const i = m[e.red];
    if (!i) m[e.red] = { orig: e, ultimo: e, enlace: e.enlace ?? "", cuando: cuandoPub(e), correcciones: [] };
    else {
      i.correcciones.push(e); i.ultimo = e;
      if (e.enlace) i.enlace = e.enlace;
      if (e.publicadoEn) i.cuando = e.publicadoEn;
    }
  }
  return m;
}

/** Un evento de publicación es corrección si antes ya había una publicación en esa misma red. */
export function esCorreccion(p: PiezaE, ev: Evento) {
  if (ev.etapa !== "publica" || !ev.red || ev.estadoNuevo !== "LISTO") return false;
  let vigente = false;
  for (const e of asc(p)) {
    if (e.id === ev.id) return vigente;
    if (e.etapa === "publica" && e.red === ev.red) {
      if (e.estadoNuevo === "LISTO") vigente = true;
      else if (e.estadoNuevo === "RECHAZADO") vigente = false;
    }
  }
  return vigente;
}

/** ¿El enlace apunta a una publicación concreta (no al perfil ni a la página)? */
const PERMALINK: Record<Red, RegExp> = {
  INSTAGRAM: /instagram\.com\/(reels?|p|tv)\/[\w-]+/i,
  FACEBOOK: /(facebook\.com\/(reel\/\d+|watch\/?\?v=\d+|.+\/(videos|posts)\/[\w.-]+|share\/(r|v|p)\/|\d+_\d+|photo(\.php)?\/?\?fbid=\d+|permalink\.php\?story_fbid=)|fb\.watch\/)/i,
  YOUTUBE: /(youtube\.com\/(shorts\/|watch\?v=)|youtu\.be\/)[\w-]+/i,
  TIKTOK: /(tiktok\.com\/@[^/]+\/video\/\d+|vm\.tiktok\.com\/\w+)/i,
  LINKEDIN: /linkedin\.com\/(posts\/|feed\/update\/)/i,
};
export const esEnlaceDePublicacion = (red: Red, url?: string | null) => !!url && PERMALINK[red].test(url);

/**
 * Estado de una red para el botón «Volver a publicar»:
 * se habilita si la publicación falló (error de la publicación automática) o si quedó registrada
 * con un enlace que no es de una publicación real; se deshabilita si está publicada de verdad o en proceso.
 */
export function estadoRed(p: PiezaE, red: Red, fila?: { estado: string; error: string | null; intentos: number } | null) {
  const info = pubInfo(p)[red];
  if (info && esEnlaceDePublicacion(red, info.enlace)) return { puede: false, motivo: "Publicada" } as const;
  // TikTok confirma la publicación por API pero solo da el enlace del video en los posts públicos.
  if (info && red === "TIKTOK" && fila?.estado === "PUBLICADO") return { puede: false, motivo: "Publicada" } as const;
  if (info) return { puede: true, motivo: "El enlace registrado no es de una publicación (por ejemplo, el perfil)." } as const;
  if (fila?.estado === "ERROR") return { puede: true, motivo: `Falló la publicación automática${fila.intentos >= 3 ? " (sin más reintentos)" : ""}: ${fila.error ?? "error"}` } as const;
  if (fila?.estado === "PROCESANDO") return { puede: false, motivo: "Publicando" } as const;
  return { puede: false, motivo: "Sin publicar" } as const;
}

export function estadoEtapa<E extends EvMin>(p: PiezaMin<E>, k: string): { s: Estado; last: E | null } {
  let s: Estado = "PENDIENTE";
  let last: E | null = null;
  for (const e of asc(p)) if (e.etapa === k) { s = e.estadoNuevo; last = e; }
  // Las piezas creadas en la web (o antes de existir esta etapa) no pasan por aprobación de idea.
  if (k === "idea" && !last) s = "LISTO";
  if (k === "publica") {
    const n = Object.keys(publicadas(p)).length, tot = redesDe(p).length;
    if (n) s = n >= tot ? "LISTO" : "EN_CURSO";
  }
  return { s, last };
}

export function actual(p: PiezaMin): { et: EtapaDef; s: Estado } | null {
  for (const et of ETAPAS[p.tipo]) {
    const { s } = estadoEtapa(p, et.k);
    if (s !== "LISTO") return { et, s };
  }
  return null;
}

/** Piezas cuya etapa actual espera aprobación de un socio, con quién la mandó a revisión. */
export function porAprobar(ps: PiezaE[]) {
  return ps.flatMap((p) => {
    const cur = actual(p);
    if (!cur || cur.s !== "EN_REVISION") return [];
    const envio = estadoEtapa(p, cur.et.k).last!;
    const conEnlace = [...p.eventos].reverse().find((e) => e.etapa === cur.et.k && e.enlace);
    return [{ p, et: cur.et, envio, enlace: conEnlace?.enlace ?? "" }];
  });
}

export function miembros(grupo: Grupo, users: User[]): User[] {
  const socios = users.filter((u) => u.rol === "SOCIO" && u.activo);
  if (grupo === "BOT") return users.filter((u) => u.rol === "BOT");
  if (grupo === "SOCIOS") return socios;
  if (grupo === "EDITORES") return socios.filter((u) => /edici/i.test(u.area));
  const dueño = (process.env.ATOM_OWNER_EMAIL ?? "").toLowerCase();
  const d = socios.find((u) => u.email?.toLowerCase() === dueño) ?? socios.find((u) => /sistemas/i.test(u.area));
  return d ? [d] : socios;
}

export function nombreGrupo(grupo: Grupo, users: User[]): string {
  if (grupo === "SOCIOS") return "cualquier socio";
  return miembros(grupo, users).map((u) => u.name ?? u.email).join(" o ");
}

/** Socio que tomó la etapa (la marcó En curso) si sigue sin terminar. */
export function tomadoPor(p: PiezaE, et: EtapaDef, users: User[]): User | null {
  const ids = new Set(miembros(et.grupo, users).map((u) => u.id));
  const ev = asc(p).filter((e) => e.etapa === et.k && e.estadoNuevo === "EN_CURSO").pop();
  return ev && ids.has(ev.usuarioId) && estadoEtapa(p, et.k).s !== "LISTO" ? ev.usuario : null;
}

export function quien(p: PiezaE, users: User[]): string {
  const cur = actual(p);
  if (!cur) return "—";
  if (cur.s === "EN_REVISION") return "Aprueba cualquier socio";
  const t = tomadoPor(p, cur.et, users);
  return t ? (t.name ?? "") : nombreGrupo(cur.et.grupo, users);
}

export function atrasado(p: PiezaE, ahora = new Date()): boolean {
  const limite = new Date(p.fechaPublicacion);
  limite.setUTCHours(28, 59, 0, 0); // 23:59 en Ecuador (UTC-5) del día de publicación
  return limite < ahora && actual(p) !== null;
}

/** Marca de que la pieza pasó a una etapa desde el tablero (la etapa sigue Pendiente hasta que alguien la tome). */
export const esInicio = (e: Pick<Evento, "etapa" | "estadoAnterior" | "estadoNuevo">) =>
  e.etapa !== "publica" && e.estadoAnterior === "PENDIENTE" && e.estadoNuevo === "PENDIENTE";

export const ultimo = (p: PiezaE) => asc(p).pop() ?? null;

/** Momento de una publicación: el que escribió el socio o, si no hay, el del registro. */
export const cuandoPub = (e: Evento) => e.publicadoEn ?? e.createdAt;

/** Si se registró más de 15 min después de publicarse, devuelve la hora del registro para mostrarla aparte. */
export const registradoDespues = (e: Evento, tz: string) =>
  e.publicadoEn && +e.createdAt - +e.publicadoEn > 15 * 60e3 ? fmt(e.createdAt, tz) : null;

/** "2026-11-05T08:30" escrito en la zona `tz` → Date en UTC. */
export function localAUtc(s: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const supuesto = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(supuesto)).map((x) => [x.type, x.value]),
  );
  const visto = Date.UTC(+partes.year, +partes.month - 1, +partes.day, +partes.hour, +partes.minute);
  return new Date(supuesto - (visto - supuesto));
}

/** Date → "2026-11-05T08:30" en la zona `tz` (para el valor de un input datetime-local). */
export function utcALocal(d: Date, tz: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function fmt(d: Date, tz: string) {
  return d
    .toLocaleString("es-EC", { timeZone: tz, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })
    .replace(".", "");
}
export function fdia(d: Date) {
  const m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d.getUTCDate()} ${m.at(d.getUTCMonth())}`;
}
export const tzNombre = (tz: string) =>
  ({ "America/Guayaquil": "hora de Ecuador", "America/Panama": "hora de Panamá", UTC: "UTC" } as Record<string, string>)[tz] ?? tz;
