/**
 * Asegura que existan los espacios por defecto.
 * Se ejecuta en el build, después de `prisma db push`.
 * Motivo: `db push` crea las tablas pero NO ejecuta los INSERT de las
 * migraciones SQL, así que en una base Postgres nueva la tabla Espacio
 * queda vacía y la página principal falla con P2025
 * (`prisma.espacio.findFirstOrThrow()` sin registros).
 * Es repetible: si un espacio ya existe (por slug), no lo toca.
 *
 * Espacios:
 * - id 1, "ciencia-3d": legado Reels 3D, se conserva.
 * - id 2, "cronicas-del-tiempo": canal de YouTube Crónicas del Tiempo.
 */
import { db } from "../src/lib/db";

const ESPACIO_CRONICAS = {
  id: 2,
  slug: "cronicas-del-tiempo",
  nombre: "Crónicas del Tiempo",
  nicho: "Historias paranormales en español",
  publico: "Hispanohablantes 18-45, interesados en misterio y terror",
  promesa: "Hay historias que nunca desaparecen",
  idioma: "Español",
  tono: "Misterioso y cinematográfico",
  estilo: "cronicas",
  voz: "",
  musica: "",
  formatos: ["Miniserie", "Episodio largo", "Short", "Expediente"],
  fuentes: "Expedientes y testimonios verificados; ficción del Universo Crónicas",
  hashtags: "#CronicasDelTiempo #ExpedientesParanormales #HistoriasParanormales",
  reelsPorDia: 1,
  videoLargo: "si",
  horarios: ["15:00", "16:00", "17:00"],
  zonaHoraria: "America/Guayaquil",
};

async function main() {
  const existente = await db.espacio.findUnique({ where: { id: 1 } });
  if (existente) {
    console.log(`Espacio por defecto: ya existe (${existente.slug}).`);
  } else {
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

  const cronicas = await db.espacio.findUnique({ where: { slug: ESPACIO_CRONICAS.slug } });
  if (cronicas) {
    console.log(`Espacio Crónicas del Tiempo: ya existe (id ${cronicas.id}).`);
    return;
  }
  await db.espacio.create({ data: ESPACIO_CRONICAS });
  console.log("Espacio Crónicas del Tiempo: creado (cronicas-del-tiempo, id 2).");
}

main()
  .catch((e) => {
    console.warn(`Espacio por defecto: no se pudo asegurar (${(e as Error).message}).`);
  })
  .finally(() => db.$disconnect());
