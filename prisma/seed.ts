/**
 * Carga inicial: socios y bot (desde la variable SOCIOS) y las piezas que ya están en producción.
 * Uso: npm run db:seed  (después de npm run db:migrate)
 */
import { PrismaClient, type Red, type TipoPieza } from "@prisma/client";
import { sincronizarUsuarios } from "../src/lib/socios";

const db = new PrismaClient();
const V4: Red[] = ["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK"];

const PIEZAS: { titulo: string; tipo: TipoPieza; fecha: string; formato: string; duracionSeg?: number; serie?: string; parte?: string; carpetaDrive?: string }[] = [
  { titulo: "Bomba atómica en tu ciudad", tipo: "VIDEO_3D", fecha: "2026-11-01", formato: "Dato curioso", duracionSeg: 90, serie: "Bomba nuclear", parte: "1/2", carpetaDrive: "https://drive.google.com/drive/folders/1NBj1spKdj2_5ZT8Q65vXfn4E72PeqQHI" },
  { titulo: "Bomba nuclear: lo que le pasa a tu cuerpo", tipo: "VIDEO_ATOM", fecha: "2026-11-03", formato: "Dato curioso", duracionSeg: 57, serie: "Bomba nuclear", parte: "2/2" },
  { titulo: "Radiación P2: ¿cuánta recibes en un vuelo?", tipo: "VIDEO_3D", fecha: "2026-11-04", formato: "Miniserie", duracionSeg: 90, serie: "Radiación", parte: "2/2" },
];

async function main() {
  await db.espacio.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1, slug: "ciencia-3d", nombre: "Ciencia 3D", nicho: "Divulgación científica con animación 3D",
      publico: "Curiosos de 18 a 34 años", promesa: "Ciencia sorprendente explicada en menos de dos minutos.",
      idioma: "Español latino", tono: "Curioso", estilo: "cosmos", voz: "", musica: "Asombro",
      formatos: ["Dato curioso", "Mito", "Escala", "Miniserie"], fuentes: "NASA\nESA\nNational Geographic",
      hashtags: "#ciencia #datoscuriosos #curiosidades #reels", reelsPorDia: 1, videoLargo: "no",
      horarios: ["12:30", "18:30", "21:00"],
    },
  });
  await sincronizarUsuarios();
  const cesar = await db.user.findFirst({ where: { rol: "SOCIO" }, orderBy: { createdAt: "asc" } });
  if (!cesar) throw new Error("Define la variable SOCIOS antes del seed.");
  for (const p of PIEZAS) {
    const existe = await db.pieza.findFirst({ where: { titulo: p.titulo } });
    if (existe) continue;
    await db.pieza.create({
      data: { titulo: p.titulo, tipo: p.tipo, redes: V4, formato: p.formato, fechaPublicacion: new Date(p.fecha + "T00:00:00Z"),
        duracionSeg: p.duracionSeg, serie: p.serie, parte: p.parte, carpetaDrive: p.carpetaDrive, creadoPorId: cesar.id },
    });
  }
  console.log("Listo: socios, bot y", PIEZAS.length, "piezas.");
}

main().finally(() => db.$disconnect());
