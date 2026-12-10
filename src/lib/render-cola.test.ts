import assert from "node:assert/strict";
import { test } from "node:test";
import { archivosGuion, archivosVoz, esUrlBlob, estaTomado, queFalta } from "./render-cola";

const B = "https://4grwq1ptmnxlcaaa.public.blob.vercel-storage.com";
let n = 0;
const ev = (etapa: string, estadoNuevo: string, extra: { nota?: string; enlace?: string; min?: number } = {}) => ({
  id: ++n, etapa, red: null, estadoNuevo, usuarioId: "u", enlace: extra.enlace ?? null, nota: extra.nota ?? null,
  createdAt: new Date(Date.UTC(2026, 10, 20, 10, extra.min ?? n)),
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pieza = (eventos: any[], tipo = "EPISODIO_LARGO") => ({ id: 1, tipo, redes: ["INSTAGRAM"], eventos }) as any;
const NOTA = `Archivos: guion=${B}/piezas/27/guion-abc.json texto=${B}/piezas/27/texto_elevenlabs-xyz.txt · 194 palabras, ~85 s · datos verificados con NASA (enlace)`;

test("lee guion y texto de la nota del guion enviado a revisión", () => {
  const p = pieza([ev("guion", "EN_REVISION", { nota: NOTA }), ev("guion", "LISTO")]);
  assert.deepEqual(archivosGuion(p), { guion: `${B}/piezas/27/guion-abc.json`, texto: `${B}/piezas/27/texto_elevenlabs-xyz.txt` });
});

test("usa el último guion que trae archivos (corregido tras un rechazo)", () => {
  const p = pieza([
    ev("guion", "EN_REVISION", { nota: NOTA }), ev("guion", "RECHAZADO", { nota: "cambiar la cifra" }),
    ev("guion", "EN_REVISION", { nota: `Archivos: guion=${B}/g2.json texto=${B}/t2.txt` }), ev("guion", "LISTO"),
  ]);
  assert.equal(archivosGuion(p).texto, `${B}/t2.txt`);
});

test("no acepta direcciones fuera de nuestro Blob", () => {
  assert.equal(esUrlBlob("https://evil.example.com/t.txt"), false);
  const p = pieza([ev("guion", "EN_REVISION", { nota: "Archivos: guion=https://evil.example.com/g.json texto=https://evil.example.com/t.txt" })]);
  assert.deepEqual(archivosGuion(p), {});
});

test("voz: audio del enlace y alineación de la nota", () => {
  const p = pieza([ev("voz", "LISTO", { enlace: `${B}/piezas/1/voz-a.mp3`, nota: `Voz generada por API (m), 80.0 s. Archivos: alineacion=${B}/piezas/1/voz-b.json guion=${B}/g.json` })]);
  assert.deepEqual(archivosVoz(p), { audio: `${B}/piezas/1/voz-a.mp3`, alineacion: `${B}/piezas/1/voz-b.json` });
});

test("qué falta: en Crónicas no hay etapa «voz» ni render en laptop, así que nunca hay nada en cola", () => {
  const g = [ev("guion", "EN_REVISION", { nota: NOTA }), ev("guion", "LISTO")];
  assert.equal(queFalta(pieza(g)), "nada");
  const v = [...g, ev("narracion", "LISTO", { enlace: `${B}/v.mp3` })];
  assert.equal(queFalta(pieza(v)), "nada");
  assert.equal(queFalta(pieza([...v, ev("video", "EN_REVISION", { enlace: `${B}/f.mp4` })])), "nada");
  assert.equal(queFalta(pieza([ev("guion", "EN_REVISION", { nota: NOTA })])), "nada");
  assert.equal(queFalta(pieza(v, "SHORT_YT")), "nada");
});

test("video rechazado: en Crónicas tampoco vuelve a la cola del trabajador de render", () => {
  const p = pieza([ev("guion", "LISTO", { min: 1 }), ev("narracion", "LISTO", { enlace: `${B}/v.mp3`, min: 2 }),
    ev("video", "EN_REVISION", { enlace: `${B}/f.mp4`, min: 3 }), ev("video", "RECHAZADO", { nota: "otra escena", min: 4 })]);
  assert.equal(queFalta(p), "nada");
  assert.equal(queFalta(p, new Date(Date.UTC(2026, 10, 20, 10, 3))), "nada");
  assert.equal(queFalta(p, new Date(Date.UTC(2026, 10, 20, 10, 5))), "nada");
});

test("candado del render: vence a las 3 horas", () => {
  const ahora = new Date(Date.UTC(2026, 10, 20, 12));
  assert.equal(estaTomado(null, ahora), false);
  assert.equal(estaTomado(new Date(+ahora - 2 * 3600e3), ahora), true);
  assert.equal(estaTomado(new Date(+ahora - 4 * 3600e3), ahora), false);
});
