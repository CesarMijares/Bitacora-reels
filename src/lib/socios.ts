import { db } from "./db";

export type SocioCfg = { email: string; nombre: string; area: string; zona: string; telefono: string };

/** Lee la variable SOCIOS: correo:nombre:area:zona:telefono separados por ; */
export function sociosCfg(): SocioCfg[] {
  return (process.env.SOCIOS ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [email, nombre, area, zona, telefono] = s.split(":");
      return {
        email: (email ?? "").toLowerCase(),
        nombre: nombre ?? email,
        area: area ?? "",
        zona: zona || "America/Guayaquil",
        telefono: telefono ?? "",
      };
    });
}

export const esSocioAutorizado = (email?: string | null) =>
  !!email && sociosCfg().some((s) => s.email === email.toLowerCase());

/**
 * Crea o actualiza los socios y el bot. Se llama al iniciar sesión y desde el seed.
 * Crónicas, 2026-12-10: SOCIOS debe tener solo a James. Leonard y Oswaldo salen
 * del esquema: cualquier socio que ya no esté en SOCIOS queda desactivado (activo=false),
 * así no ve piezas, no aprueba y no recibe avisos de WhatsApp. No se borra su historial.
 */
export async function sincronizarUsuarios() {
  for (const s of sociosCfg()) {
    // El teléfono de SOCIOS solo se usa si el socio no puso uno propio en /avisos.
    const actual = await db.user.findUnique({ where: { email: s.email }, select: { telefono: true } });
    await db.user.upsert({
      where: { email: s.email },
      update: { name: s.nombre, area: s.area, zonaHoraria: s.zona, rol: "SOCIO", activo: true, ...(actual?.telefono ? {} : { telefono: s.telefono }) },
      create: { email: s.email, name: s.nombre, area: s.area, zonaHoraria: s.zona, telefono: s.telefono, rol: "SOCIO" },
    });
  }
  const emails = sociosCfg().map((s) => s.email);
  if (emails.length) {
    await db.user.updateMany({
      where: { rol: "SOCIO", email: { notIn: emails } },
      data: { activo: false },
    });
  }
  await db.user.upsert({
    where: { email: "muse@bot.local" },
    update: { name: "Muse", area: "Guion, narración y video por API", rol: "BOT" },
    create: { email: "muse@bot.local", name: "Muse", area: "Guion, narración y video por API", zonaHoraria: "UTC", rol: "BOT", avisoModo: "PAUSA" },
  });
}

export async function botUser() {
  return db.user.findUniqueOrThrow({ where: { email: "muse@bot.local" } });
}

