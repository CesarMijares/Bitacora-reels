/**
 * Carga inicial: socios y bot (desde la variable SOCIOS) y las piezas de Crónicas que ya están en producción.
 * Crónicas, 2026-12-10: SOCIOS debe tener solo a James. El bot es Muse (muse@bot.local).
 * Uso: npm run db:seed  (después de npm run db:migrate)
 */
import { PrismaClient, type Red, type TipoPieza } from "@prisma/client";
import { sincronizarUsuarios } from "../src/lib/socios";

const db = new PrismaClient();
const YT: Red[] = ["YOUTUBE"];

const PIEZAS: { titulo: string; tipo: TipoPieza; fecha: string; formato: string; duracionSeg?: number; serie?: string; parte?: string; carpetaDrive?: string }[] = [
  { titulo: "El Archivista te está esperando | Crónicas del Tiempo", tipo: "SHORT_YT", fecha: "2026-12-13", formato: "Short", duracionSeg: 43, serie: "Crónicas del Tiempo", parte: "Presentación" },
  { titulo: "La Casa del Reloj — La casa que nunca duerme", tipo: "EPISODIO_LARGO", fecha: "2026-12-20", formato: "Miniserie", duracionSeg: 900, serie: "La Casa del Reloj", parte: "1/3" },
  { titulo: "La Casa del Reloj — El hombre de las fotografías", tipo: "EPISODIO_LARGO", fecha: "2026-12-27", formato: "Miniserie", duracionSeg: 900, serie: "La Casa del Reloj", parte: "2/3" },
];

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
  // Espacio del canal (upsert por slug, único): si ya existe no se toca.
  const cronicas = await db.espacio.upsert({
    where: { slug: ESPACIO_CRONICAS.slug },
    update: {},
    create: ESPACIO_CRONICAS,
  });
  await sincronizarUsuarios();
  const james = await db.user.findFirst({ where: { rol: "SOCIO" }, orderBy: { createdAt: "asc" } });
  if (!james) throw new Error("Define la variable SOCIOS antes del seed (solo James).");
  for (const p of PIEZAS) {
    const existe = await db.pieza.findFirst({ where: { titulo: p.titulo } });
    if (existe) continue;
    await db.pieza.create({
      data: { titulo: p.titulo, tipo: p.tipo, redes: YT, formato: p.formato, fechaPublicacion: new Date(p.fecha + "T00:00:00Z"),
        duracionSeg: p.duracionSeg, serie: p.serie, parte: p.parte, carpetaDrive: p.carpetaDrive, creadoPorId: james.id,
        // Las piezas de Crónicas van al espacio del canal si existe; si no, quedan en el espacio por defecto (id 1).
        espacioId: cronicas?.id ?? 1 },
    });
  }
  console.log("Listo: socios, bot y", PIEZAS.length, "piezas.");
}

main().finally(() => db.$disconnect());
