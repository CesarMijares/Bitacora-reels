/**
 * Asegura que exista el espacio por defecto (id 1, "Ciencia 3D").
 * Se ejecuta en el build, después de `prisma db push`.
 * Motivo: `db push` crea las tablas pero NO ejecuta los INSERT de las
 * migraciones SQL, así que en una base Postgres nueva la tabla Espacio
 * queda vacía y la página principal falla con P2025
 * (`prisma.espacio.findFirstOrThrow()` sin registros).
 * Es repetible: si el espacio ya existe, no lo toca.
 */
import { db } from "../src/lib/db";

async function main() {
  const existente = await db.espacio.findUnique({ where: { id: 1 } });
  if (existente) {
    console.log(`Espacio por defecto: ya existe (${existente.slug}).`);
    return;
  }
  await db.espacio.create({
    data: {
      id: 1,
      slug: "ciencia-3d",
      nombre: "Ciencia 3D",
      nicho: "Divulgación científica con animación 3D",
      publico: "Curiosos de 18 a 34 años",
      promesa: "Ciencia sorprendente explicada en menos de dos minutos.",
      idioma: "Español latino",
      tono: "Curioso",
      estilo: "cosmos",
      voz: "",
      musica: "Asombro",
      formatos: ["Dato curioso", "Mito", "Escala", "Miniserie"],
      fuentes: "NASA\nESA\nNational Geographic",
      hashtags: "#ciencia #datoscuriosos #curiosidades #reels",
      reelsPorDia: 1,
      videoLargo: "no",
      horarios: ["12:30", "18:30", "21:00"],
    },
  });
  console.log("Espacio por defecto: creado (ciencia-3d, id 1).");
}

main()
  .catch((e) => {
    console.warn(`Espacio por defecto: no se pudo asegurar (${(e as Error).message}).`);
  })
  .finally(() => db.$disconnect());
