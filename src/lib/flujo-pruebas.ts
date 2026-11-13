import type { Estado, Red, TipoPieza } from "@prisma/client";
import type { PiezaFlujo } from "@/lib/flujo";

export const SOCIO_A = "socio-a", SOCIO_B = "socio-b", BOT = "bot";
const DRIVE = "https://drive.google.com/file/d/abc/view";

type Ev = { etapa: string; estadoNuevo: Estado; red?: Red; enlace?: string | null; usuarioId?: string };

/** Pieza de prueba: los eventos van en orden, un minuto entre cada uno. */
export function pieza(tipo: TipoPieza, eventos: Ev[], extra: Partial<PiezaFlujo> = {}): PiezaFlujo & { id: number } {
  return {
    id: 1, tipo, redes: ["INSTAGRAM", "TIKTOK"],
    eventos: eventos.map((e, i) => ({
      id: i + 1, etapa: e.etapa, red: e.red ?? null, estadoNuevo: e.estadoNuevo,
      enlace: e.enlace === undefined ? (e.estadoNuevo === "EN_REVISION" || e.estadoNuevo === "LISTO" ? DRIVE : null) : e.enlace,
      usuarioId: e.usuarioId ?? BOT, createdAt: new Date(Date.UTC(2026, 10, 1, 12, i)),
    })),
    ...extra,
  };
}

/** Eventos que dejan Listas las etapas dadas. */
export const listas = (...ks: string[]): Ev[] => ks.map((etapa) => ({ etapa, estadoNuevo: "LISTO" as const, usuarioId: SOCIO_B }));
