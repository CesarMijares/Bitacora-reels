import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisoHorario, comparables, cortesPendientes, indices, leerPrueba, mediana, nuevaPrueba, proponerHorario, reemplazarHorario,
  resultadoPrueba, tablaHorarios, type Medida,
} from "./rendimiento";

const AHORA = new Date("2026-11-13T17:00:00Z");
const DIA = 864e5;
const HORARIOS = ["12:30", "18:30", "21:00"];
let pieza = 0;
/** Una publicación de `horario` hace `dias` días con esas vistas a 24 h. */
const m = (horario: string, dias: number, vistas: number | null, extra: Partial<Medida> = {}): Medida =>
  ({ piezaId: ++pieza, red: "INSTAGRAM", horario, publicadoEn: new Date(+AHORA - dias * DIA), corte: 24, horas: 23.8, vistas, ...extra });
/** `porSemana` publicaciones por semana de cada horario durante `semanas`, con las vistas que diga `vistas(horario, semana)`. */
const serie = (semanas: number, porSemana: number, vistas: (h: string, semana: number) => number) =>
  HORARIOS.flatMap((h) => Array.from({ length: semanas * porSemana }, (_, i) => {
    const semana = Math.floor(i / porSemana);
    return m(h, semana * 7 + 1 + (i % porSemana) * 2, vistas(h, semana));
  }));

// ---------- Mediana ----------
test("mediana: impar, par, desordenada y vacía", () => {
  assert.equal(mediana([5]), 5);
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
  assert.equal(mediana([10, 10, 10, 10]), 10);
  assert.equal(mediana([]), null);
});

test("mediana: un video viral no mueve el resultado (el promedio sí)", () => {
  const vistas = [900, 1000, 1100, 1000, 950, 2_000_000];
  assert.equal(mediana(vistas), 1000);
  assert.ok(vistas.reduce((a, b) => a + b, 0) / vistas.length > 300_000);
});

test("mediana: no altera la lista que recibe", () => {
  const xs = [3, 1, 2];
  mediana(xs);
  assert.deepEqual(xs, [3, 1, 2]);
});

// ---------- Qué mediciones cuentan ----------
test("comparables: solo las de 24 h, con vistas y tomadas a tiempo", () => {
  const ms = [m("12:30", 2, 100), m("12:30", 2, 100, { corte: 72, horas: 71.9 }), m("12:30", 2, null), m("12:30", 2, 100, { horas: 39 }), m("12:30", 2, 100, { horas: 30 })];
  assert.equal(comparables(ms).length, 2);
});

test("índices: cada medición se compara con la mediana de su red", () => {
  const ms = [m("12:30", 1, 100), m("18:30", 1, 200), m("21:00", 1, 300), m("12:30", 1, 5000, { red: "YOUTUBE" }), m("18:30", 1, 10000, { red: "YOUTUBE" })];
  const i = indices(ms);
  assert.deepEqual(i.filter((x) => x.red === "INSTAGRAM").map((x) => x.indice), [0.5, 1, 1.5]);
  assert.deepEqual(i.filter((x) => x.red === "YOUTUBE").map((x) => +x.indice.toFixed(3)), [0.667, 1.333]);
  assert.deepEqual(indices([m("12:30", 1, 0), m("18:30", 1, 0)]), [], "una red con mediana 0 no se compara");
});

// ---------- Tabla ----------
test("tabla: mediana por red, publicaciones medidas y mínimo de 8 para comparar", () => {
  pieza = 0;
  const ms = [
    ...Array.from({ length: 8 }, (_, i) => m("18:30", i + 1, 1000 + i * 10)),
    ...Array.from({ length: 7 }, (_, i) => m("12:30", i + 1, 400)),
  ];
  const t = tablaHorarios(ms, HORARIOS, AHORA);
  assert.deepEqual(t.map((f) => f.horario), HORARIOS);
  const [h1230, h1830, h2100] = t;
  assert.equal(h1830.publicaciones, 8);
  assert.equal(h1830.comparable, true);
  assert.deepEqual(h1830.porRed.INSTAGRAM, { mediana: 1035, n: 8 });
  assert.equal(h1230.publicaciones, 7);
  assert.equal(h1230.comparable, false, "con 7 todavía no se compara");
  assert.deepEqual(h2100, { horario: "21:00", publicaciones: 0, porRed: {}, indice: null, comparable: false, tendencia: null });
});

test("tabla: una pieza medida en dos redes cuenta como una publicación y un horario viejo sigue saliendo", () => {
  const a = m("18:30", 1, 100), b = { ...m("18:30", 1, 900, { red: "YOUTUBE" }), piezaId: a.piezaId };
  const t = tablaHorarios([a, b, m("13:30", 3, 50)], HORARIOS, AHORA);
  assert.equal(t.find((f) => f.horario === "18:30")!.publicaciones, 1);
  assert.ok(t.some((f) => f.horario === "13:30"));
});

test("tabla: tendencia = últimas 3 semanas frente a las anteriores", () => {
  const ms = serie(6, 3, (h, semana) => (h === "21:00" ? (semana < 3 ? 2000 : 1000) : 1000));
  const t = tablaHorarios(ms, HORARIOS, AHORA);
  assert.ok(t.find((f) => f.horario === "21:00")!.tendencia! > 50, "21:00 sube");
  assert.equal(t.find((f) => f.horario === "18:30")!.tendencia, 0);
  assert.equal(tablaHorarios(serie(2, 3, () => 1000), HORARIOS, AHORA)[0].tendencia, null, "sin semanas anteriores no hay tendencia");
});

// ---------- Regla del aviso ----------
test("aviso: un horario por debajo del 70 % de los otros durante 3 semanas seguidas", () => {
  const a = avisoHorario(serie(3, 3, (h) => (h === "12:30" ? 600 : 1000)), HORARIOS, AHORA);
  assert.deepEqual(a, { horario: "12:30", propuesto: "13:30", caida: 40, texto: "El horario 12:30 rinde 40 % menos. ¿Probar 13:30?" });
});

test("aviso: en el 70 % justo, o por encima, no avisa", () => {
  assert.equal(avisoHorario(serie(3, 3, (h) => (h === "12:30" ? 700 : 1000)), HORARIOS, AHORA), null);
  assert.equal(avisoHorario(serie(3, 3, (h) => (h === "12:30" ? 900 : 1000)), HORARIOS, AHORA), null);
  assert.equal(avisoHorario(serie(3, 3, () => 1000), HORARIOS, AHORA), null);
});

test("aviso: dos semanas flojas no bastan; tienen que ser tres seguidas", () => {
  // Floja las dos últimas semanas, normal la tercera hacia atrás
  assert.equal(avisoHorario(serie(3, 3, (h, s) => (h === "12:30" && s < 2 ? 500 : 1000)), HORARIOS, AHORA), null);
  // Floja, normal, floja: no son seguidas
  assert.equal(avisoHorario(serie(3, 3, (h, s) => (h === "12:30" && s !== 1 ? 500 : 1000)), HORARIOS, AHORA), null);
});

test("aviso: hacen falta al menos 8 publicaciones medidas en el horario", () => {
  // 2 por semana × 3 semanas = 6 publicaciones por horario
  assert.equal(avisoHorario(serie(3, 2, (h) => (h === "12:30" ? 300 : 1000)), HORARIOS, AHORA), null);
  // 6 recientes + 2 anteriores = 8
  const ms = [...serie(3, 2, (h) => (h === "12:30" ? 300 : 1000)), ...HORARIOS.flatMap((h) => [m(h, 30, 1000), m(h, 33, 1000)])];
  assert.equal(avisoHorario(ms, HORARIOS, AHORA)?.horario, "12:30");
});

test("aviso: una semana sin mediciones del horario no cuenta como floja", () => {
  const ms = serie(4, 3, (h) => (h === "12:30" ? 500 : 1000)).filter((x) => !(x.horario === "12:30" && +AHORA - +x.publicadoEn > 7 * DIA && +AHORA - +x.publicadoEn < 14 * DIA));
  assert.equal(avisoHorario(ms, HORARIOS, AHORA), null);
});

test("aviso: un video viral en el horario flojo no lo salva, ni uno en los otros lo hunde", () => {
  const flojo = serie(3, 3, (h) => (h === "12:30" ? 500 : 1000));
  flojo.find((x) => x.horario === "12:30")!.vistas = 3_000_000;
  assert.equal(avisoHorario(flojo, HORARIOS, AHORA)?.horario, "12:30");
  const parejo = serie(3, 3, () => 1000);
  parejo.find((x) => x.horario === "21:00")!.vistas = 3_000_000;
  assert.equal(avisoHorario(parejo, HORARIOS, AHORA), null);
});

test("aviso: con dos horarios flojos avisa del peor; los horarios que ya no se usan no entran", () => {
  const a = avisoHorario(serie(3, 3, (h) => (h === "12:30" ? 300 : 1000)), HORARIOS, AHORA);
  assert.equal(a?.caida, 70);
  const viejos = serie(3, 3, (h) => (h === "12:30" ? 300 : 1000));
  assert.equal(avisoHorario(viejos, ["18:30", "21:00"], AHORA), null);
});

test("aviso: las redes se comparan cada una con su escala", () => {
  // YouTube tiene diez veces más vistas en todos los horarios: no convierte en flojo a nadie.
  const ms = serie(3, 3, () => 1000).flatMap((x) => [x, { ...x, red: "YOUTUBE", vistas: 10_000 }]);
  assert.equal(avisoHorario(ms, HORARIOS, AHORA), null);
});

// ---------- Propuesta y prueba ----------
test("propuesta: una hora después; si choca con otro horario, una hora antes", () => {
  assert.equal(proponerHorario("12:30", HORARIOS), "13:30");
  assert.equal(proponerHorario("18:30", ["12:30", "18:30", "19:00"]), "17:30");
  assert.equal(proponerHorario("20:30", ["12:30", "20:30", "21:00"]), "19:30");
  assert.equal(proponerHorario("23:30", ["12:30", "23:30"]), "22:30");
  assert.equal(proponerHorario("12:00", ["11:00", "12:00", "13:00"]), null);
});

test("prueba: el propuesto reemplaza al flojo durante 2 semanas y la lista queda ordenada", () => {
  const p = nuevaPrueba({ horario: "12:30", propuesto: "13:30", caida: 40, texto: "" }, { id: "u1", nombre: "César" }, AHORA);
  assert.equal(+new Date(p.fin) - +new Date(p.inicio), 14 * DIA);
  assert.deepEqual(reemplazarHorario(HORARIOS, p.flojo, p.propuesto), ["13:30", "18:30", "21:00"]);
  assert.deepEqual(reemplazarHorario(["13:30", "18:30", "21:00"], p.propuesto, p.flojo), HORARIOS);
  assert.deepEqual(leerPrueba(JSON.parse(JSON.stringify(p))), p);
  assert.equal(leerPrueba(null), null);
  assert.equal(leerPrueba({ flojo: "12:30" }), null);
});

test("prueba: compara el propuesto (durante) con el flojo (3 semanas antes) y espera un día más por las mediciones", () => {
  const inicio = new Date(+AHORA - 14 * DIA);
  const p = nuevaPrueba({ horario: "12:30", propuesto: "13:30", caida: 40, texto: "" }, { id: "u1", nombre: "César" }, inicio);
  const ms = [
    ...[15, 18, 21, 25, 30].map((d) => m("12:30", d, 500)), // flojo, antes de la prueba
    ...[1, 3, 5, 8, 11].map((d) => m("13:30", d, 900)), // propuesto, durante
    ...Array.from({ length: 20 }, (_, i) => m("18:30", i + 1, 1000)),
  ];
  const r = resultadoPrueba(p, ms, AHORA);
  assert.equal(r.estado, "EN_CURSO", "termina hoy, pero faltan las mediciones de 24 h del último día");
  assert.deepEqual([r.flojo, r.propuesto], [{ indice: 0.5, n: 5 }, { indice: 0.9, n: 5 }]);
  assert.equal(r.diferencia, 80);
  assert.equal(resultadoPrueba(p, ms, new Date(+AHORA + DIA)).estado, "LISTA");
  const sinDatos = resultadoPrueba(p, ms.filter((x) => x.horario !== "13:30"), AHORA);
  assert.equal(sinDatos.diferencia, null);
});

// ---------- Cuándo medir ----------
test("medición: a las 24 h y a las 72 h (desde una hora antes), una sola vez y dentro de la ventana", () => {
  const pub = new Date("2026-11-10T17:30:00Z");
  const en = (h: number, hechos: number[] = []) => cortesPendientes(pub, hechos, new Date(+pub + h * 36e5));
  assert.deepEqual(en(22.9), []);
  assert.deepEqual(en(23.75), [24], "la llamada del mismo horario al día siguiente llega unos minutos antes");
  assert.deepEqual(en(30), [24]);
  assert.deepEqual(en(30, [24]), []);
  assert.deepEqual(en(71.5, [24]), [72]);
  assert.deepEqual(en(71.5), [72], "si se pasó la ventana de las 24 h, ese corte queda sin medir");
  assert.deepEqual(en(80, [24, 72]), []);
  assert.deepEqual(en(120), []);
});
