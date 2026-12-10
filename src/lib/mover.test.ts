/**
 * Prueba del endpoint POST /api/piezas/:id/mover con el handler real y `registrarAvance` real.
 * Solo se sustituyen la base de datos (en memoria), la sesión, el WhatsApp y la caché de Next.
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, it, mock } from "node:test";
import { pathToFileURL } from "node:url";
import path from "node:path";
import type { Estado, Red } from "@prisma/client";

type Ev = { id: number; piezaId: number; etapa: string; red: Red | null; usuarioId: string; estadoAnterior: Estado; estadoNuevo: Estado;
  nota: string | null; enlace: string | null; origen: string; ip: string | null; publicadoEn: Date | null; createdAt: Date };

const socio = (id: string, name: string) => ({ id, name, email: `${id}@x.test`, rol: "SOCIO", activo: true, area: "Edición", telefono: "+593990000000", avisoModo: "TODOS", avisoPropios: true, zonaHoraria: "America/Guayaquil" });
const USERS = [socio("ana", "Ana"), socio("leo", "Leo"), { ...socio("bot", "Muse"), rol: "BOT" }];
const DRIVE = "https://drive.google.com/file/d/abc/view";

const bd = { publicarEn: null as Date | null, eventos: [] as Ev[], publicaciones: [] as { piezaId: number; red: Red; estado: string }[], whatsapps: [] as string[], sesion: null as string | null, reloj: 0 };
const conUsuario = (e: Ev) => ({ ...e, usuario: USERS.find((u) => u.id === e.usuarioId)! });
function alta(d: Partial<Ev>) {
  const e = { red: null, nota: null, enlace: null, ip: null, publicadoEn: null, origen: "WEB", ...d, id: bd.eventos.length + 1, createdAt: new Date(Date.UTC(2026, 10, 1, 12, 0, bd.reloj++)) } as Ev;
  bd.eventos.push(e);
  return e;
}
const db = {
  pieza: {
    findUnique: async ({ where }: { where: { id: number } }) => where.id !== 1 ? null : {
      id: 1, titulo: "Fobos: la luna que se cae", tipo: "EPISODIO_LARGO", redes: ["INSTAGRAM", "TIKTOK"], espacioId: 1,
      fechaPublicacion: new Date("2026-11-14T00:00:00Z"), publicarEn: bd.publicarEn, espacio: { horarios: ["12:30"], zonaHoraria: "America/Guayaquil" },
      eventos: bd.eventos.map(conUsuario), publicaciones: bd.publicaciones,
    },
    update: async ({ data }: { data: { publicarEn: Date | null } }) => { bd.publicarEn = data.publicarEn; return {}; },
  },
  espacio: { findUnique: async () => ({ horarios: ["12:30"], zonaHoraria: "America/Guayaquil" }) },
  evento: {
    create: async ({ data }: { data: Partial<Ev> }) => conUsuario(alta(data)),
    createMany: async ({ data }: { data: Partial<Ev>[] }) => ({ count: data.map(alta).length }),
  },
  user: {
    findMany: async () => USERS,
    findUnique: async ({ where }: { where: { id: string } }) => USERS.find((u) => u.id === where.id) ?? null,
  },
  notificacion: { create: async () => ({}) },
  publicacionRed: {
    deleteMany: async ({ where }: { where: { estado: { in: string[] } } }) => {
      bd.publicaciones = bd.publicaciones.filter((x) => !where.estado.in.includes(x.estado));
      return {};
    },
  },
  $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
};

const src = (f: string) => pathToFileURL(path.resolve("src", f)).href;
mock.module(src("lib/db.ts"), { namedExports: { db } });
mock.module(src("auth.ts"), { namedExports: { auth: async () => (bd.sesion ? { user: { id: bd.sesion } } : null) } });
mock.module(src("lib/whatsapp.ts"), { namedExports: { enviarWhatsApp: async (_tel: string, texto: string) => { bd.whatsapps.push(texto); return { ok: true }; } } });
mock.module("next/cache", { namedExports: { revalidatePath: () => {} } });

// Se importan después de sustituir los módulos, para que el handler use la base en memoria.
let POST: typeof import("@/app/api/piezas/[id]/mover/route").POST;
let actual: typeof import("@/lib/estado").actual, estadoEtapa: typeof import("@/lib/estado").estadoEtapa;
let evaluarMovimiento: typeof import("@/lib/flujo").evaluarMovimiento;
before(async () => {
  ({ POST } = await import("@/app/api/piezas/[id]/mover/route"));
  ({ actual, estadoEtapa } = await import("@/lib/estado"));
  ({ evaluarMovimiento } = await import("@/lib/flujo"));
});

async function mover(cuerpo: unknown, cabeceras: Record<string, string> = {}) {
  const req = new Request("http://x.test/api/piezas/1/mover", { method: "POST", headers: { "content-type": "application/json", ...cabeceras }, body: JSON.stringify(cuerpo) });
  const r = await POST(req, { params: Promise.resolve({ id: "1" }) });
  return { status: r.status, cuerpo: (await r.json()) as { ok?: string; error?: string; tipo?: string } };
}
const pieza = async () => (await db.pieza.findUnique({ where: { id: 1 } }))! as unknown as Parameters<typeof actual>[0];
const estado = async (k: string) => estadoEtapa(await pieza(), k).s;
/** Deja la pieza con el guion En revisión (enviado por Muse) y la idea aprobada. */
function guionEnRevision() {
  alta({ piezaId: 1, etapa: "idea", usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO" });
  alta({ piezaId: 1, etapa: "guion", usuarioId: "bot", estadoAnterior: "PENDIENTE", estadoNuevo: "EN_REVISION", enlace: DRIVE, origen: "API" });
}

beforeEach(() => { bd.publicarEn = null; bd.eventos = []; bd.publicaciones = []; bd.whatsapps = []; bd.sesion = "ana"; bd.reloj = 0; });

describe("POST /api/piezas/:id/mover", () => {
  it("401 sin sesión, aunque llegue el token de Muse", async () => {
    guionEnRevision();
    bd.sesion = null;
    process.env.MUSE_API_TOKEN = "token-de-muse-de-pruebas-0123456789";
    const r = await mover({ destino: "narracion" }, { authorization: `Bearer ${process.env.MUSE_API_TOKEN}` });
    assert.equal(r.status, 401);
    assert.equal(await estado("guion"), "EN_REVISION");
  });

  it("401 si la sesión es del bot o de un socio inactivo", async () => {
    guionEnRevision();
    bd.sesion = "bot";
    assert.equal((await mover({ destino: "narracion" })).status, 401);
  });

  it("400 si no dice a dónde", async () => {
    assert.equal((await mover({ nota: "sin destino" })).status, 400);
  });

  it("aprobar_y_avanzar: registra la aprobación (con la nota) y el inicio de la siguiente, y avisa por WhatsApp", async () => {
    guionEnRevision();
    const r = await mover({ destino: "narracion", desde: "guion", nota: "Buen gancho" });
    assert.equal(r.status, 200, r.cuerpo.error);
    assert.equal(r.cuerpo.tipo, "aprobar_y_avanzar");
    const [aprobacion, inicio] = bd.eventos.slice(-2);
    assert.deepEqual([aprobacion.etapa, aprobacion.estadoAnterior, aprobacion.estadoNuevo, aprobacion.usuarioId, aprobacion.nota, aprobacion.enlace],
      ["guion", "EN_REVISION", "LISTO", "ana", "Buen gancho", DRIVE]);
    assert.deepEqual([inicio.etapa, inicio.estadoAnterior, inicio.estadoNuevo, inicio.usuarioId], ["narracion", "PENDIENTE", "PENDIENTE", "ana"]);
    assert.equal(actual(await pieza())?.et.k, "narracion");
    assert.equal(await estado("narracion"), "PENDIENTE"); // la producción diaria la toma como siempre
    assert.ok(bd.whatsapps.length > 0 && bd.whatsapps[0].includes("Guion: En revisión → Listo"));
  });

  it("409 cuando el estado cambió: otro socio rechazó el guion mientras se arrastraba", async () => {
    guionEnRevision();
    // En el navegador de Ana la regla lo permitía…
    assert.equal(evaluarMovimiento(await pieza(), "narracion", { desde: "guion", usuarioId: "ana" }).tipo, "aprobar_y_avanzar");
    // …pero Leo lo rechaza antes de que ella suelte la tarjeta.
    alta({ piezaId: 1, etapa: "guion", usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "RECHAZADO", nota: "Cifra dudosa" });
    const n = bd.eventos.length;
    const r = await mover({ destino: "narracion", desde: "guion" });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, "El guion fue rechazado: hay que corregirlo.");
    assert.equal(bd.eventos.length, n, "no registra nada");
    assert.equal(bd.whatsapps.length, 0);
  });

  it("409 cuando otro socio ya la devolvió a una etapa anterior", async () => {
    guionEnRevision();
    alta({ piezaId: 1, etapa: "idea", usuarioId: "leo", estadoAnterior: "LISTO", estadoNuevo: "RECHAZADO", nota: "Otro tema mejor" });
    const r = await mover({ destino: "narracion", desde: "guion" });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, "La pieza cambió mientras la movías: ahora está en Idea.");
  });

  it("avanzar: si otro socio ya aprobó, soltarla en la siguiente no falla ni duplica la aprobación", async () => {
    guionEnRevision();
    alta({ piezaId: 1, etapa: "guion", usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO", enlace: DRIVE });
    const r = await mover({ destino: "narracion", desde: "guion" });
    assert.deepEqual([r.status, r.cuerpo.tipo], [200, "avanzar"]);
    assert.equal(bd.eventos.filter((e) => e.etapa === "guion" && e.estadoNuevo === "LISTO").length, 1);
    assert.equal(bd.whatsapps.length, 0);
  });

  it("409 al saltar etapas y al mover una pieza ya publicada", async () => {
    guionEnRevision();
    assert.equal((await mover({ destino: "video" })).status, 409);
    for (const etapa of ["guion", "narracion", "video"]) alta({ piezaId: 1, etapa, usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO", enlace: DRIVE });
    alta({ piezaId: 1, etapa: "publica", red: "INSTAGRAM", usuarioId: "bot", estadoAnterior: "PENDIENTE", estadoNuevo: "LISTO", enlace: "https://www.instagram.com/reel/abc/" });
    const r = await mover({ destino: "guion", nota: "Hay que rehacer el cierre" });
    assert.deepEqual([r.status, r.cuerpo.error], [409, "Ya está publicada en Instagram."]);
  });

  it("422 cuando falta la nota al retroceder (o tiene menos de 10 caracteres)", async () => {
    guionEnRevision();
    const n = bd.eventos.length;
    for (const cuerpo of [{ destino: "idea" }, { destino: "idea", nota: "" }, { destino: "idea", nota: "  muy corta " }]) {
      const r = await mover(cuerpo);
      assert.equal(r.status, 422, JSON.stringify(cuerpo));
      assert.match(r.cuerpo.error!, /al menos 10 caracteres/);
    }
    assert.equal(bd.eventos.length, n, "no registra nada");
  });

  it("retroceder: el destino queda Rechazado con la nota y las etapas posteriores vuelven a Pendiente", async () => {
    guionEnRevision();
    alta({ piezaId: 1, etapa: "guion", usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO", enlace: DRIVE });
    alta({ piezaId: 1, etapa: "narracion", usuarioId: "bot", estadoAnterior: "PENDIENTE", estadoNuevo: "LISTO", enlace: DRIVE, origen: "API" });
    alta({ piezaId: 1, etapa: "video", usuarioId: "bot", estadoAnterior: "PENDIENTE", estadoNuevo: "EN_REVISION", enlace: DRIVE, origen: "API" });
    bd.publicaciones = [{ piezaId: 1, red: "TIKTOK", estado: "MANUAL" }];
    const r = await mover({ destino: "guion", desde: "video", nota: "El dato del minuto 2 está mal: revisar la cifra" });
    assert.equal(r.status, 200, r.cuerpo.error);
    assert.equal(r.cuerpo.tipo, "retroceder");
    assert.deepEqual([await estado("idea"), await estado("guion"), await estado("narracion"), await estado("video"), await estado("publica")],
      ["LISTO", "RECHAZADO", "PENDIENTE", "PENDIENTE", "PENDIENTE"]);
    const rechazo = bd.eventos.find((e) => e.etapa === "guion" && e.estadoNuevo === "RECHAZADO")!;
    assert.deepEqual([rechazo.usuarioId, rechazo.nota], ["ana", "El dato del minuto 2 está mal: revisar la cifra"]);
    assert.equal(actual(await pieza())?.et.k, "guion");
    assert.ok(bd.whatsapps[0].includes("Motivo: El dato del minuto 2"), "avisa como cualquier rechazo");
    assert.equal(bd.publicaciones.length, 0);
  });

  it("retroceder desde Publicación: libera el día y la hora que tenía asignados", async () => {
    guionEnRevision();
    for (const etapa of ["guion", "narracion", "video"]) alta({ piezaId: 1, etapa, usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO", enlace: DRIVE });
    bd.publicarEn = new Date("2026-11-14T17:30:00Z");
    const r = await mover({ destino: "video", desde: "publica", nota: "Los subtítulos se salen del cuadro" });
    assert.equal(r.status, 200, r.cuerpo.error);
    assert.equal(bd.publicarEn, null);
    assert.equal(bd.eventos.at(-1)!.nota, "Se quitó la hora de publicación.");
    assert.deepEqual([await estado("video"), actual(await pieza())?.et.k], ["RECHAZADO", "video"]);
  });

  it("409 al devolver una pieza que la publicación automática ya subió o está subiendo", async () => {
    guionEnRevision();
    for (const etapa of ["guion", "narracion", "video"]) alta({ piezaId: 1, etapa, usuarioId: "leo", estadoAnterior: "EN_REVISION", estadoNuevo: "LISTO", enlace: DRIVE });
    bd.publicaciones = [{ piezaId: 1, red: "TIKTOK", estado: "PUBLICADO" }];
    assert.equal((await mover({ destino: "guion", nota: "Hay que rehacer el cierre" })).cuerpo.error, "Ya está publicada en TikTok.");
    bd.publicaciones = [{ piezaId: 1, red: "INSTAGRAM", estado: "PROCESANDO" }];
    const r = await mover({ destino: "guion", nota: "Hay que rehacer el cierre" });
    assert.deepEqual([r.status, r.cuerpo.error], [409, "Se está publicando en Instagram: espera a que termine."]);
  });
});
