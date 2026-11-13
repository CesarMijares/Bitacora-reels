import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";

/** Usuario con sesión iniciada o redirige al login. */
export async function socioActual() {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  const u = await db.user.findUnique({ where: { id: s.user.id } });
  if (!u || u.rol !== "SOCIO" || !u.activo) redirect("/login?error=1");
  return u;
}

/** Socio con sesión iniciada, o null. Para los endpoints, que responden 401 en vez de redirigir. */
export async function socioDeSesion() {
  const s = await auth();
  if (!s?.user?.id) return null;
  const u = await db.user.findUnique({ where: { id: s.user.id } });
  return u && u.rol === "SOCIO" && u.activo ? u : null;
}

/** Piezas con su bitácora; con espacioId, solo las de ese espacio. */
export const piezasConEventos = (espacioId?: number) =>
  db.pieza.findMany({
    where: espacioId ? { espacioId } : undefined,
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } },
    orderBy: { fechaPublicacion: "asc" },
  });
