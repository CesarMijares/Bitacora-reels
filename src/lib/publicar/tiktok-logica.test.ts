import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MB, anotarInicio, estadoTokens, faltanScopes, fichaVigente, leerFicha, postInfo, privacidadesPermitidas, puedeIniciar,
  tokensDeRespuesta, trocear, validarFicha, type CreadorTikTok, type EntradaFicha, type FichaTikTok,
} from "./tiktok-logica";

const AHORA = Date.UTC(2026, 10, 13, 12, 0, 0);
const MIN = 60e3, DIA = 86400e3;

// ---------- Tokens ----------
test("tokens: la respuesta del canje fija los vencimientos (24 h y 365 días)", () => {
  const t = tokensDeRespuesta({ access_token: "a1", refresh_token: "r1", open_id: "o1", scope: "user.info.basic,video.publish,video.upload", expires_in: 86400, refresh_expires_in: 31536000 }, AHORA);
  assert.equal(t.venceAcceso, AHORA + DIA);
  assert.equal(t.venceRefresco, AHORA + 365 * DIA);
  assert.deepEqual(t.inicios, []);
  assert.deepEqual(faltanScopes(t.scope), []);
});

test("tokens: el refresh_token rota y se guarda siempre el nuevo, con su nuevo vencimiento", () => {
  const previo = tokensDeRespuesta({ access_token: "a1", refresh_token: "r1", open_id: "o1", scope: "s", expires_in: 86400, refresh_expires_in: 31536000 }, AHORA);
  previo.inicios = [AHORA - MIN];
  const despues = AHORA + 23 * 3600e3;
  const t = tokensDeRespuesta({ access_token: "a2", refresh_token: "r2", expires_in: 86400, refresh_expires_in: 31536000 }, despues, previo);
  assert.equal(t.access_token, "a2");
  assert.equal(t.refresh_token, "r2");
  assert.equal(t.open_id, "o1", "conserva el open_id si el refresco no lo trae");
  assert.equal(t.venceRefresco, despues + 365 * DIA);
  assert.deepEqual(t.inicios, [AHORA - MIN], "conserva el contador de inicios");
});

test("tokens: si el refresco no trae refresh_token conserva el anterior y su vencimiento", () => {
  const previo = tokensDeRespuesta({ access_token: "a1", refresh_token: "r1", open_id: "o1" }, AHORA);
  const t = tokensDeRespuesta({ access_token: "a2" }, AHORA + DIA, previo);
  assert.equal(t.refresh_token, "r1");
  assert.equal(t.venceRefresco, previo.venceRefresco);
});

test("tokens: una respuesta de error lanza el motivo de TikTok", () => {
  assert.throws(() => tokensDeRespuesta({ error: "invalid_grant", error_description: "Authorization code is expired." }, AHORA), /Authorization code is expired/);
  assert.throws(() => tokensDeRespuesta({ access_token: "a" }, AHORA), /permiso permanente/);
});

test("tokens: se refresca cuando faltan menos de 10 minutos", () => {
  const t = { venceAcceso: AHORA + DIA, venceRefresco: AHORA + 365 * DIA };
  assert.equal(estadoTokens(t, AHORA), "VIGENTE");
  assert.equal(estadoTokens(t, t.venceAcceso - 11 * MIN), "VIGENTE");
  assert.equal(estadoTokens(t, t.venceAcceso - 10 * MIN), "REFRESCAR");
  assert.equal(estadoTokens(t, t.venceAcceso - 9 * MIN), "REFRESCAR");
  assert.equal(estadoTokens(t, t.venceAcceso + DIA), "REFRESCAR", "access vencido pero refresh vigente");
});

test("tokens: con el refresh_token vencido la red queda sin conexión", () => {
  const t = { venceAcceso: AHORA - DIA, venceRefresco: AHORA - 1 };
  assert.equal(estadoTokens(t, AHORA), "VENCIDO");
});

test("tokens: detecta permisos que el socio no aceptó", () => {
  assert.deepEqual(faltanScopes("user.info.basic,video.upload"), ["video.publish"]);
});

// ---------- Límites ----------
test("límites: 6 inicios por minuto", () => {
  const cinco = [10, 20, 30, 40, 50].map((s) => AHORA - s * 1000);
  assert.equal(puedeIniciar(cinco, AHORA).ok, true);
  const seis = [...cinco, AHORA - 55e3];
  const r = puedeIniciar(seis, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.motivo, /por minuto/);
  assert.equal(puedeIniciar(seis, AHORA + 61e3).ok, true, "pasado el minuto se puede otra vez");
});

test("límites: 15 posts al día por cuenta", () => {
  const quince = Array.from({ length: 15 }, (_, i) => AHORA - (i + 1) * 3600e3);
  const r = puedeIniciar(quince, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.motivo, /al día/);
  assert.equal(puedeIniciar(quince.slice(1), AHORA).ok, true);
  assert.equal(puedeIniciar(quince, AHORA + 10 * 3600e3).ok, true, "los de hace más de 24 h no cuentan");
});

test("límites: anotarInicio agrega el nuevo y descarta los de más de 24 h", () => {
  assert.deepEqual(anotarInicio([AHORA - 25 * 3600e3, AHORA - 3600e3], AHORA), [AHORA - 3600e3, AHORA]);
});

// ---------- Troceo ----------
const cubre = (total: number, rangos: { ini: number; fin: number }[]) => {
  assert.equal(rangos[0].ini, 0);
  assert.equal(rangos.at(-1)!.fin, total - 1);
  rangos.slice(1).forEach((r, i) => assert.equal(r.ini, rangos[i].fin + 1, "sin huecos ni solapes"));
};

test("troceo: menos de 5 MB va en un solo trozo", () => {
  const t = trocear(3 * MB + 7);
  assert.deepEqual(t, { chunk_size: 3 * MB + 7, total_chunk_count: 1, rangos: [{ ini: 0, fin: 3 * MB + 6 }] });
});

test("troceo: un archivo que cabe en un trozo va entero", () => {
  assert.equal(trocear(10 * MB).total_chunk_count, 1);
  assert.equal(trocear(8 * MB).chunk_size, 8 * MB);
});

test("troceo: el último trozo se lleva el resto", () => {
  const total = 25 * MB + 123;
  const t = trocear(total);
  assert.equal(t.chunk_size, 10 * MB);
  assert.equal(t.total_chunk_count, 2);
  assert.equal(t.total_chunk_count, Math.floor(total / t.chunk_size));
  assert.deepEqual(t.rangos, [{ ini: 0, fin: 10 * MB - 1 }, { ini: 10 * MB, fin: total - 1 }]);
  cubre(total, t.rangos);
});

test("troceo: múltiplo exacto y un byte más", () => {
  assert.equal(trocear(30 * MB).total_chunk_count, 3);
  const t = trocear(10 * MB + 1);
  assert.equal(t.total_chunk_count, 1);
  cubre(10 * MB + 1, t.rangos);
});

test("troceo: cada trozo mide de 5 a 64 MB y el último hasta 128 MB, con cualquier tamaño", () => {
  for (const trozo of [5 * MB, 10 * MB, 64 * MB]) {
    for (const total of [5 * MB, 5 * MB + 1, 64 * MB, 64 * MB + 1, 127 * MB, 128 * MB - 1, 128 * MB, 500 * MB + 99, 1024 * MB]) {
      const t = trocear(total, trozo);
      cubre(total, t.rangos);
      assert.equal(t.rangos.length, t.total_chunk_count);
      const tam = t.rangos.map((r) => r.fin - r.ini + 1);
      assert.equal(tam.reduce((a, b) => a + b, 0), total);
      if (t.total_chunk_count > 1) {
        tam.slice(0, -1).forEach((n) => assert.ok(n >= 5 * MB && n <= 64 * MB && n === t.chunk_size));
        assert.ok(tam.at(-1)! >= t.chunk_size && tam.at(-1)! <= 128 * MB);
      } else assert.ok(total < 2 * trozo && total <= 128 * MB, "un solo trozo: el archivo entero o el «último», de menos de dos trozos");
      assert.equal(t.total_chunk_count, Math.max(1, Math.floor(total / t.chunk_size)));
    }
  }
});

test("troceo: rechaza archivos vacíos y trozos fuera de rango", () => {
  assert.throws(() => trocear(0), /vacío/);
  assert.throws(() => trocear(100 * MB, 4 * MB), /entre 5 y 64/);
  assert.throws(() => trocear(100 * MB, 65 * MB), /entre 5 y 64/);
});

// ---------- Ficha ----------
const creador: CreadorTikTok = {
  usuario: "cronicasdeltiempo", nombre: "Crónicas del Tiempo", avatar: "https://p16.tiktokcdn.com/a.jpg",
  opciones: ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"], comentariosOff: false, duoOff: false, stitchOff: true, maxSeg: 600,
};
const base: EntradaFicha = { privacidad: "PUBLIC_TO_EVERYONE", comentarios: false, duo: false, stitch: false, comercial: false, marcaPropia: false, marcaTerceros: false, acepta: true };
const ctx = { duracionSeg: 60, auditada: true };
const error = (x: Partial<EntradaFicha>, c = creador, k: { duracionSeg: number | null; auditada: boolean } = ctx) => { const r = validarFicha({ ...base, ...x }, c, k); return r.ok ? null : r.error; };

test("ficha: válida con lo mínimo; las interacciones quedan desactivadas por defecto", () => {
  const r = validarFicha(base, creador, ctx);
  assert.ok(r.ok);
  assert.deepEqual(r.datos, { privacidad: "PUBLIC_TO_EVERYONE", comentarios: false, duo: false, stitch: false, marca: null });
});

test("ficha: la privacidad no tiene valor por defecto y debe estar entre las opciones del creador", () => {
  assert.match(error({ privacidad: "" })!, /Elige quién/);
  assert.match(error({ privacidad: "FOLLOWER_OF_CREATOR" })!, /ya no está entre las opciones/);
  assert.match(error({ privacidad: "CUALQUIERA" })!, /ya no está entre las opciones/);
});

test("ficha: sin auditoría solo se permite «Solo yo»", () => {
  assert.deepEqual(privacidadesPermitidas(creador.opciones, false), ["SELF_ONLY"]);
  assert.deepEqual(privacidadesPermitidas(creador.opciones, true), creador.opciones);
  assert.match(error({}, creador, { duracionSeg: 60, auditada: false })!, /Solo yo hasta que TikTok apruebe la app/);
  assert.equal(error({ privacidad: "SELF_ONLY" }, creador, { duracionSeg: 60, auditada: false }), null);
});

test("ficha: no se puede permitir lo que el creador tiene desactivado", () => {
  assert.match(error({ stitch: true })!, /stitch desactivado/);
  assert.equal(error({ comentarios: true, duo: true }), null);
  assert.match(error({ comentarios: true }, { ...creador, comentariosOff: true })!, /comentarios desactivados/);
});

test("ficha: contenido comercial exige marcar al menos una opción", () => {
  assert.match(error({ comercial: true })!, /tu marca, contenido de marca o ambos/);
  assert.equal(error({ comercial: true, marcaPropia: true }), null);
  const r = validarFicha({ ...base, comercial: true, marcaPropia: true, marcaTerceros: true }, creador, ctx);
  assert.ok(r.ok && r.datos.marca?.propia && r.datos.marca.terceros);
});

test("ficha: el contenido de marca no puede ser privado; «tu marca» sí", () => {
  assert.match(error({ comercial: true, marcaTerceros: true, privacidad: "SELF_ONLY" })!, /no puede ser privado/);
  assert.equal(error({ comercial: true, marcaPropia: true, privacidad: "SELF_ONLY" }), null);
  assert.equal(error({ comercial: false, marcaTerceros: true, privacidad: "SELF_ONLY" }), null, "con el interruptor apagado no cuenta");
});

test("ficha: sin aceptación no se confirma", () => {
  assert.match(error({ acepta: false })!, /aceptación/);
});

test("ficha: si el video dura más que max_video_post_duration_sec no se puede programar", () => {
  assert.match(error({}, creador, { duracionSeg: 601, auditada: true })!, /admite hasta 600 s/);
  assert.equal(error({}, creador, { duracionSeg: 600, auditada: true }), null);
  assert.equal(error({}, creador, { duracionSeg: null, auditada: true }), null);
});

const ficha: FichaTikTok = { privacidad: "PUBLIC_TO_EVERYONE", comentarios: true, duo: false, stitch: false, marca: { propia: true, terceros: false }, aceptado: { fecha: "2026-11-13T12:00:00.000Z", socioId: "u1", socio: "César" } };

test("ficha guardada: leerFicha acepta la completa y rechaza la incompleta («falta confirmar»)", () => {
  assert.deepEqual(leerFicha(ficha), ficha);
  assert.equal(leerFicha(null), null);
  assert.equal(leerFicha({ ...ficha, aceptado: undefined }), null);
  assert.equal(leerFicha({ ...ficha, privacidad: "" }), null);
});

test("al publicar: la privacidad elegida debe seguir en las opciones", () => {
  assert.equal(fichaVigente(ficha, creador, ctx), null);
  assert.match(fichaVigente(ficha, { ...creador, opciones: ["SELF_ONLY"] }, ctx)!, /ya no está entre las opciones.*Vuelve a confirmar/);
  assert.match(fichaVigente(ficha, creador, { duracionSeg: 60, auditada: false })!, /Solo yo/);
  assert.equal(fichaVigente(ficha, { ...creador, comentariosOff: true }, ctx), null, "una interacción desactivada después no bloquea");
});

test("post_info: invierte las casillas, respeta lo desactivado por el creador y recorta el título a 2.200", () => {
  const p = postInfo(ficha, { ...creador, comentariosOff: true }, "Título #ciencia");
  assert.deepEqual(p, { title: "Título #ciencia", privacy_level: "PUBLIC_TO_EVERYONE", disable_comment: true, disable_duet: true, disable_stitch: true, brand_organic_toggle: true, brand_content_toggle: false });
  assert.equal(postInfo(ficha, creador, "x").disable_comment, false);
  assert.equal([...postInfo(ficha, creador, "😀".repeat(3000)).title].length, 2200);
});
