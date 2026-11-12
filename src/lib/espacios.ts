import { cookies } from "next/headers";
import type { Espacio } from "@prisma/client";
import { db } from "./db";
import { HASHTAGS_BASE } from "./espacios-datos";

export const COOKIE_ESPACIO = "espacio";

export const listaEspacios = () => db.espacio.findMany({ orderBy: { id: "asc" } });

/** Espacio elegido en el selector (cookie); si no hay o está archivado, el primero activo. */
export async function espacioActivo(): Promise<Espacio> {
  const id = Number((await cookies()).get(COOKIE_ESPACIO)?.value);
  const lista = await db.espacio.findMany({ where: { activo: true }, orderBy: { id: "asc" } });
  return lista.find((e) => e.id === id) ?? lista[0] ?? (await db.espacio.findFirstOrThrow({ orderBy: { id: "asc" } }));
}

/** Página de Facebook del espacio. El primero usa FB_PAGE_ID de Vercel mientras no se elija otra. */
export const pageIdDe = (e: Pick<Espacio, "id" | "fbPageId">) => e.fbPageId || (e.id === 1 ? process.env.FB_PAGE_ID || null : null);
export const hashtagsDe = (e?: Pick<Espacio, "hashtags"> | null) => e?.hashtags.trim() || HASHTAGS_BASE;
