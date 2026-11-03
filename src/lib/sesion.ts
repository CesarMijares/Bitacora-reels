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

export const piezasConEventos = () =>
  db.pieza.findMany({
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } },
    orderBy: { fechaPublicacion: "asc" },
  });
