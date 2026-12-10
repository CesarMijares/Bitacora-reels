/**
 * Carga en la base las piezas de la hoja «Control de producción · Reels 3D» (noviembre 2026).
 * Legado de Reels 3D: las piezas viejas se cargan como SHORT_YT en el esquema Crónicas.
 * Se puede correr varias veces: si una pieza ya existe (mismo título), la salta.
 * No manda avisos de WhatsApp: los avances iniciales se guardan directo en la bitácora.
 * Uso: npm run db:control
 */
import { PrismaClient, type Estado, type Red, type TipoPieza } from "@prisma/client";
import { sincronizarUsuarios } from "../src/lib/socios";

const db = new PrismaClient();
const V4: Red[] = ["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK"];
const DRIVE_BOMBA = "https://drive.google.com/drive/folders/1NBj1spKdj2_5ZT8Q65vXfn4E72PeqQHI";

type Avance = { etapa: string; estado: Estado; enlace?: string; nota?: string };
type Fila = {
  fecha: string; titulo: string; formato: string; dur: number; tipo?: TipoPieza;
  serie?: string; parte?: string; carpetaDrive?: string; otrosTitulos?: string[]; avances?: Avance[];
};

// Fecha, título, formato y duración tal como están en la hoja. «Línea: Por definir» se carga como Short.
const FILAS: Fila[] = [
  { fecha: "2026-11-01", titulo: "¿Qué pasaría si cae una bomba atómica en tu ciudad?", formato: "Dato curioso", dur: 90,
    serie: "Bomba nuclear", parte: "1/2", carpetaDrive: DRIVE_BOMBA, otrosTitulos: ["Bomba atómica en tu ciudad"],
    avances: [
      { etapa: "guion", estado: "LISTO", enlace: DRIVE_BOMBA, nota: "Guion aprobado (cargado desde la hoja de control)" },
      { etapa: "video", estado: "EN_CURSO", nota: "Clips de 20 s listos; falta subirlos a la carpeta 2 Video sin voz" },
    ] },
  { fecha: "2026-11-03", titulo: "Bomba nuclear: lo que le pasa a tu cuerpo", formato: "Dato curioso", dur: 57, tipo: "SHORT_YT",
    serie: "Bomba nuclear", parte: "2/2" },
  { fecha: "2026-11-04", titulo: "Radiación P2: ¿cuánta recibes en un vuelo?", formato: "Miniserie", dur: 90, serie: "Radiación", parte: "2/2" },
  { fecha: "2026-11-03", titulo: "La química de la colada morada", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-04", titulo: "Las estrellas fugaces son granos de arena", formato: "Escala", dur: 90 },
  { fecha: "2026-11-05", titulo: "Un tsunami viaja tan rápido como un avión", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-06", titulo: "Fobos P1: Marte se va a quedar sin una luna", formato: "Miniserie", dur: 90, serie: "Fobos", parte: "1/2" },
  { fecha: "2026-11-07", titulo: "Fobos P2: la nave que fue por 10 gramos", formato: "Miniserie", dur: 90, serie: "Fobos", parte: "2/2" },
  { fecha: "2026-11-08", titulo: "Mito: un rayo nunca cae dos veces", formato: "Mito", dur: 90 },
  { fecha: "2026-11-09", titulo: "431 de cada millón: el CO₂ récord", formato: "Escala", dur: 120 },
  { fecha: "2026-11-10", titulo: "¿Qué pasaría si la Tierra dejara de girar?", formato: "Dato curioso", dur: 120 },
  { fecha: "2026-11-11", titulo: "¿Cuánta electricidad gasta la IA?", formato: "Escala", dur: 90 },
  { fecha: "2026-11-12", titulo: "Tus pulmones extendidos miden media cancha", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-13", titulo: "Tu cuerpo brilla en la oscuridad", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-14", titulo: "800 millones con diabetes", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-15", titulo: "Mito: solo usas el 10 % del cerebro", formato: "Mito", dur: 90 },
  { fecha: "2026-11-16", titulo: "Si la Tierra fuera una canica…", formato: "Escala", dur: 90 },
  { fecha: "2026-11-17", titulo: "Leónidas P1: la noche que llovieron estrellas", formato: "Miniserie", dur: 90, serie: "Leónidas", parte: "1/2" },
  { fecha: "2026-11-18", titulo: "Leónidas P2: polvo de cometa a 71 km/s", formato: "Miniserie", dur: 90, serie: "Leónidas", parte: "2/2" },
  { fecha: "2026-11-19", titulo: "4 de cada 10 personas sin baño seguro", formato: "Escala", dur: 90 },
  { fecha: "2026-11-20", titulo: "1 millón de conexiones por segundo", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-21", titulo: "Mito: ver TV de cerca daña la vista", formato: "Mito", dur: 90 },
  { fecha: "2026-11-22", titulo: "Mito: los murciélagos son ciegos", formato: "Mito", dur: 90 },
  { fecha: "2026-11-23", titulo: "Todos los planetas caben entre la Tierra y la Luna", formato: "Escala", dur: 90 },
  { fecha: "2026-11-24", titulo: "La superluna que casi no notas", formato: "Mito", dur: 90 },
  { fecha: "2026-11-25", titulo: "El planeta que gira acostado", formato: "Dato curioso", dur: 90 },
  { fecha: "2026-11-26", titulo: "Avión, bus o tren: ¿cuál contamina más?", formato: "Escala", dur: 120 },
  { fecha: "2026-11-27", titulo: "El truco del “antes 100, ahora 50”", formato: "Mito", dur: 90 },
  { fecha: "2026-11-28", titulo: "Espacio P1: tus huesos en órbita", formato: "Miniserie", dur: 90, serie: "Espacio", parte: "1/2" },
  { fecha: "2026-11-29", titulo: "Espacio P2: ir a Marte es como 6.600 radiografías", formato: "Miniserie", dur: 120, serie: "Espacio", parte: "2/2" },
  { fecha: "2026-11-30", titulo: "Mito: el frío te resfría", formato: "Mito", dur: 90 },
];

async function main() {
  await sincronizarUsuarios();
  const bot = await db.user.findFirst({ where: { rol: "BOT" } });
  const cesar = await db.user.findFirst({ where: { rol: "SOCIO" }, orderBy: { createdAt: "asc" } });
  if (!bot || !cesar) throw new Error("Faltan usuarios: revisa la variable SOCIOS en .env.");

  let nuevas = 0, saltadas = 0;
  for (const f of FILAS) {
    const titulos = [f.titulo, ...(f.otrosTitulos ?? [])];
    const existe = await db.pieza.findFirst({ where: { titulo: { in: titulos } } });
    if (existe) { saltadas++; console.log("  ya estaba:", existe.titulo); continue; }

    const p = await db.pieza.create({
      data: {
        titulo: f.titulo, tipo: f.tipo ?? "SHORT_YT", redes: V4, formato: f.formato,
        fechaPublicacion: new Date(f.fecha + "T00:00:00Z"), duracionSeg: f.dur,
        serie: f.serie, parte: f.parte, carpetaDrive: f.carpetaDrive, creadoPorId: cesar.id,
      },
    });
    for (const a of f.avances ?? []) {
      await db.evento.create({
        data: { piezaId: p.id, etapa: a.etapa, usuarioId: bot.id, estadoAnterior: "PENDIENTE", estadoNuevo: a.estado,
          enlace: a.enlace, nota: a.nota, origen: "API" },
      });
    }
    nuevas++; console.log("  + ", f.fecha, f.titulo);
  }
  console.log(`Listo: ${nuevas} piezas nuevas, ${saltadas} ya estaban.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
