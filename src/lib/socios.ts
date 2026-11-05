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

/** Crea o actualiza los socios y el bot. Se llama al iniciar sesión y desde el seed. */
export async function sincronizarUsuarios() {
  for (const s of sociosCfg()) {
    // El teléfono de SOCIOS solo se usa si el socio no puso uno propio en /avisos.
    const actual = await db.user.findUnique({ where: { email: s.email }, select: { telefono: true } });
    await db.user.upsert({
      where: { email: s.email },
      update: { name: s.nombre, area: s.area, zonaHoraria: s.zona, rol: "SOCIO", ...(actual?.telefono ? {} : { telefono: s.telefono }) },
      create: { email: s.email, name: s.nombre, area: s.area, zonaHoraria: s.zona, telefono: s.telefono, rol: "SOCIO" },
    });
  }
  await db.user.upsert({
    where: { email: "claude@bot.local" },
    update: {},
    create: { email: "claude@bot.local", name: "Claude", area: "Guion y diseño por API", zonaHoraria: "UTC", rol: "BOT", avisoModo: "PAUSA" },
  });
}

export async function botUser() {
  return db.user.findUniqueOrThrow({ where: { email: "claude@bot.local" } });
}

