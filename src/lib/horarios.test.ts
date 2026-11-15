import assert from "node:assert/strict";
import { test } from "node:test";
import { cuandoTexto, esHorarioDelEspacio, horariosDe, notaPublica, ordenarHorarios, siguienteHorario, siguienteHueco } from "./horarios";

// Ecuador es UTC-5 todo el año: 12:30 → 17:30Z, 18:30 → 23:30Z, 21:00 → 02:00Z del día siguiente.
const ESPACIO = { horarios: ["12:30", "18:30", "21:00"], zonaHoraria: "America/Guayaquil" };
const utc = (s: string) => new Date(`${s}:00.000Z`);
const iso = (d: Date) => d.toISOString().slice(0, 16);

test("toma el primer horario libre del día de la pieza", () => {
  const h = siguienteHueco(ESPACIO, { dia: "2026-11-13", ahora: utc("2026-11-12T15:00") }, []);
  assert.equal(iso(h), "2026-11-13T17:30"); // 12:30 de Ecuador
});

test("salta los horarios ocupados del mismo día", () => {
  const ahora = utc("2026-11-12T15:00");
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-13", ahora }, [utc("2026-11-13T17:30")])), "2026-11-13T23:30");
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-13", ahora }, [utc("2026-11-13T17:30"), utc("2026-11-13T23:30")])), "2026-11-14T02:00");
});

test("día lleno: pasa al día siguiente, y al otro si también está lleno", () => {
  const ahora = utc("2026-11-12T15:00");
  const lleno13 = [utc("2026-11-13T17:30"), utc("2026-11-13T23:30"), utc("2026-11-14T02:00")];
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-13", ahora }, lleno13)), "2026-11-14T17:30");
  const lleno14 = [...lleno13, utc("2026-11-14T17:30"), utc("2026-11-14T23:30"), utc("2026-11-15T02:00")];
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-13", ahora }, lleno14)), "2026-11-15T17:30");
});

test("hora ya pasada: usa el siguiente horario de hoy", () => {
  // 13:00 de Ecuador: el de las 12:30 ya pasó.
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora: utc("2026-11-12T18:00") }, [])), "2026-11-12T23:30");
});

test("un horario debe quedar al menos 15 minutos en el futuro", () => {
  // 18:16 de Ecuador: faltan 14 minutos para las 18:30 → pasa a las 21:00.
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora: utc("2026-11-12T23:16") }, [])), "2026-11-13T02:00");
  // 18:15 de Ecuador: faltan 15 minutos justos → todavía sirve.
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora: utc("2026-11-12T23:15") }, [])), "2026-11-12T23:30");
});

test("cambio de día: después del último horario pasa a mañana", () => {
  // 21:30 de Ecuador del 12 de noviembre.
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora: utc("2026-11-13T02:30") }, [])), "2026-11-13T17:30");
});

test("fecha de publicación ya pasada (atrasada): parte de hoy", () => {
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-01", ahora: utc("2026-11-12T15:00") }, [])), "2026-11-12T17:30");
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: null, ahora: utc("2026-11-12T15:00") }, [])), "2026-11-12T17:30");
});

test("zona horaria de Ecuador: «hoy» es el día de Ecuador, no el de UTC", () => {
  // 03:00Z del 13 = 22:00 del 12 en Ecuador. La pieza es del 12: ese día ya no quedan horarios → 12:30 del 13.
  const ahora = utc("2026-11-13T03:00");
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora }, [])), "2026-11-13T17:30");
  // 01:00Z del 13 = 20:00 del 12 en Ecuador: todavía queda el de las 21:00 del 12 (02:00Z del 13).
  assert.equal(iso(siguienteHueco(ESPACIO, { dia: "2026-11-12", ahora: utc("2026-11-13T01:00") }, [])), "2026-11-13T02:00");
});

test("otra zona horaria: los horarios se leen en la zona del espacio", () => {
  const madrid = { horarios: ["12:30"], zonaHoraria: "Europe/Madrid" }; // UTC+1 en noviembre, UTC+2 en julio
  assert.equal(iso(siguienteHueco(madrid, { dia: "2026-11-13", ahora: utc("2026-11-12T15:00") }, [])), "2026-11-13T11:30");
  assert.equal(iso(siguienteHueco(madrid, { dia: "2026-07-13", ahora: utc("2026-07-12T15:00") }, [])), "2026-07-13T10:30");
});

test("los horarios se usan en orden aunque estén guardados desordenados o repetidos", () => {
  const e = { horarios: ["21:00", "12:30", "18:30", "12:30", "25:00", 7], zonaHoraria: "America/Guayaquil" };
  assert.deepEqual(ordenarHorarios(e.horarios), ["12:30", "18:30", "21:00"]);
  assert.equal(iso(siguienteHueco(e, { dia: "2026-11-13", ahora: utc("2026-11-12T15:00") }, [])), "2026-11-13T17:30");
});

test("sin horarios o sin zona válida: 12:30, 18:30 y 21:00 de Ecuador", () => {
  assert.deepEqual(horariosDe({ horarios: null }), ["12:30", "18:30", "21:00"]);
  assert.equal(iso(siguienteHueco({ horarios: [], zonaHoraria: "No/Existe" }, { dia: "2026-11-13", ahora: utc("2026-11-12T15:00") }, [])), "2026-11-13T17:30");
});

test("textos: «jue 12 nov · 18:30» y la nota de la bitácora", () => {
  const d = utc("2026-11-12T23:30");
  assert.equal(cuandoTexto(d, "America/Guayaquil"), "jue 12 nov · 18:30");
  assert.equal(notaPublica(d, "America/Guayaquil"), "Se publica el jue 12 nov a las 18:30");
  assert.equal(cuandoTexto(utc("2026-11-13T02:00"), "America/Guayaquil"), "jue 12 nov · 21:00");
});

test("solo los horarios del espacio cuentan como horarios de publicación automática", () => {
  assert.equal(esHorarioDelEspacio(ESPACIO, "18:30"), true);
  assert.equal(esHorarioDelEspacio(ESPACIO, "22:00"), false);
});

test("una hora fuera de horario sale en el siguiente horario del espacio (al día siguiente si ya pasaron todos)", () => {
  // sáb 14 nov 22:00 de Ecuador = dom 15 nov 03:00Z → dom 15 nov 12:30 de Ecuador
  assert.equal(iso(siguienteHorario(ESPACIO, utc("2026-11-15T03:00"))), "2026-11-15T17:30");
  // 15:00 de Ecuador → 18:30 del mismo día
  assert.equal(iso(siguienteHorario(ESPACIO, utc("2026-11-14T20:00"))), "2026-11-14T23:30");
  // justo en un horario → ese mismo horario
  assert.equal(iso(siguienteHorario(ESPACIO, utc("2026-11-14T23:30"))), "2026-11-14T23:30");
});
