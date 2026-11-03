import type { Estado, Evento, Pieza, Red, User } from "@prisma/client";
import { ETAPAS, type EtapaDef, type Grupo } from "./etapas";

export type EventoU = Evento & { usuario: User };
export type PiezaE = Pieza & { eventos: EventoU[] };

export const redesDe = (p: Pieza): Red[] => (Array.isArray(p.redes) ? (p.redes as Red[]) : []);
const asc = (p: PiezaE) => [...p.eventos].sort((a, b) => +a.createdAt - +b.createdAt);

/** Primera publicación registrada en cada red. */
export function publicadas(p: PiezaE): Partial<Record<Red, EventoU>> {
  const m: Partial<Record<Red, EventoU>> = {};
  for (const e of asc(p)) if (e.etapa === "publica" && e.red && e.estadoNuevo === "LISTO" && !m[e.red]) m[e.red] = e;
  return m;
}

export function estadoEtapa(p: PiezaE, k: string): { s: Estado; last: EventoU | null } {
  let s: Estado = "PENDIENTE";
  let last: EventoU | null = null;
  for (const e of asc(p)) if (e.etapa === k) { s = e.estadoNuevo; last = e; }
  if (k === "publica") {
    const n = Object.keys(publicadas(p)).length, tot = redesDe(p).length;
    if (n) s = n >= tot ? "LISTO" : "EN_CURSO";
  }
  return { s, last };
}

export function actual(p: PiezaE): { et: EtapaDef; s: Estado } | null {
  for (const et of ETAPAS[p.tipo]) {
    const { s } = estadoEtapa(p, et.k);
    if (s !== "LISTO") return { et, s };
  }
  return null;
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

export const ultimo = (p: PiezaE) => asc(p).pop() ?? null;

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
