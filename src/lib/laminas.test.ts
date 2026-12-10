import { test } from "node:test";
import assert from "node:assert/strict";
import {
  errorEntrega, laminasDe, laminasDeNota, notaLaminas, planFacebook, planInstagram, rutaLamina, urlGuionLaminas, validarLaminas,
} from "./laminas";

const lam = (n: number, rol: string, extra: object = {}) => ({ n, rol, titular: "Marte pierde una luna", texto: "Fobos se acerca dos metros cada siglo.", visual: "Marte con Fobos en órbita baja", ...extra });
const carrusel = (n = 5) => ({
  titulo: "Fobos", formato: "1080x1350",
  laminas: Array.from({ length: n }, (_, i) => lam(i + 1, i === 0 ? "portada" : i === n - 1 ? "cierre" : i % 2 ? "dato" : "explicacion")),
});
const errores = (json: unknown, tipo: "IMAGEN" | "CARRUSEL" = "CARRUSEL") => { const r = validarLaminas(json, tipo); return r.ok ? [] : r.errores; };

// ---------- laminas.json ----------
test("laminas.json: un carrusel de 5 a 10 láminas es válido y el formato por defecto es 1080x1350", () => {
  assert.deepEqual(errores(carrusel(5)), []);
  assert.deepEqual(errores(carrusel(10)), []);
  const r = validarLaminas({ titulo: "Fobos", laminas: carrusel(5).laminas }, "CARRUSEL");
  assert.ok(r.ok && r.datos.formato === "1080x1350");
});

test("laminas.json: acepta 1080×1080 y rechaza otros formatos", () => {
  const r = validarLaminas({ ...carrusel(), formato: "1080×1080" }, "CARRUSEL");
  assert.ok(r.ok && r.datos.formato === "1080x1080");
  assert.match(errores({ ...carrusel(), formato: "1920x1080" })[0], /formato/);
});

test("laminas.json: un carrusel con menos de 5 o más de 10 láminas no pasa", () => {
  assert.match(errores(carrusel(4)).join(" "), /de 5 a 10 láminas \(hay 4\)/);
  assert.match(errores(carrusel(11)).join(" "), /de 5 a 10 láminas \(hay 11\)/);
});

test("laminas.json: una imagen lleva exactamente 1 lámina", () => {
  assert.deepEqual(errores({ titulo: "Dato", laminas: [lam(1, "dato")] }, "IMAGEN"), []);
  assert.match(errores(carrusel(5), "IMAGEN").join(" "), /Una imagen lleva 1 lámina/);
});

test("laminas.json: la primera es la portada (gancho) y la última el cierre del canal", () => {
  const g = carrusel(6);
  g.laminas[0].rol = "dato";
  g.laminas[5].rol = "explicacion";
  const e = errores(g).join(" ");
  assert.match(e, /Lámina 1: la primera es el gancho/);
  assert.match(e, /Lámina 6: la última es el cierre/);
  const h = carrusel(6);
  h.laminas[2].rol = "cierre";
  assert.match(errores(h).join(" "), /Lámina 3: el rol «cierre» solo va en la última/);
});

test("laminas.json: titular de máximo 8 palabras y texto de máximo 30", () => {
  const g = carrusel();
  g.laminas[1].titular = "uno dos tres cuatro cinco seis siete ocho nueve";
  g.laminas[2].texto = Array.from({ length: 31 }, (_, i) => `p${i}`).join(" ");
  const e = errores(g);
  assert.equal(e.length, 2);
  assert.match(e[0], /Lámina 2: el titular tiene 9 palabras \(máximo 8\)/);
  assert.match(e[1], /Lámina 3: el texto tiene 31 palabras \(máximo 30\)/);
  g.laminas[1].titular = "uno dos tres cuatro cinco seis siete *ocho*";
  g.laminas[2].texto = Array.from({ length: 30 }, (_, i) => `p${i}`).join(" ");
  assert.deepEqual(errores(g), []);
});

test("laminas.json: la cifra es opcional y va en dígitos", () => {
  const g = carrusel();
  Object.assign(g.laminas[1], { cifra: "1.300 km" });
  Object.assign(g.laminas[2], { cifra: 98 });
  assert.deepEqual(errores(g), []);
  Object.assign(g.laminas[3], { cifra: "mil trescientos" });
  assert.match(errores(g)[0], /Lámina 4: la cifra va en dígitos/);
});

test("laminas.json: numeración en orden, rol conocido y campos obligatorios", () => {
  const g = carrusel();
  g.laminas[2].n = 7;
  assert.match(errores(g)[0], /Lámina 3: «n» debe ser 3/);
  const h = carrusel();
  h.laminas[1].rol = "chiste";
  (h.laminas[2] as { visual?: string }).visual = "";
  const e = errores(h).join(" ");
  assert.match(e, /Lámina 2: falta o no es válido «rol/);
  assert.match(e, /Lámina 3: falta o no es válido «visual/);
  assert.match(errores({ laminas: [] }).join(" "), /título/);
  assert.ok(errores(null).length > 0);
});

// ---------- Notas y entrega ----------
const B = "https://abc123.public.blob.vercel-storage.com/piezas/42";
const urls = [1, 2, 3, 4, 5].map((n) => `${B}/lamina_0${n}-Xy${n}.png`);

test("notas: la dirección del laminas.json sale de «Archivos: laminas=<url>»", () => {
  assert.equal(urlGuionLaminas(`Archivos: laminas=${B}/laminas-aB1.json · 5 láminas`), `${B}/laminas-aB1.json`);
  assert.equal(urlGuionLaminas("Archivos: guion=https://otro.sitio/laminas.json"), null);
  assert.equal(urlGuionLaminas(null), null);
});

test("notas: la entrega del arte guarda las láminas en orden y se vuelven a leer", () => {
  const nota = notaLaminas(urls, "Revisar la cifra de la 3");
  assert.deepEqual(laminasDeNota(nota), urls);
  assert.match(nota, /^Láminas \(5\): /);
  assert.match(nota, /\nRevisar la cifra de la 3$/);
  assert.deepEqual(laminasDeNota("Portada: https://x.public.blob.vercel-storage.com/a.jpg"), []);
});

test("notas: laminasDe toma la última entrega del arte (la corregida tras un rechazo)", () => {
  const nuevas = urls.map((u) => u.replace(".png", "-v2.png"));
  const p = { eventos: [
    { etapa: "guion", estadoNuevo: "LISTO", nota: null },
    { etapa: "diseno", estadoNuevo: "EN_REVISION", nota: notaLaminas(urls) },
    { etapa: "diseno", estadoNuevo: "RECHAZADO", nota: "Motivo: Texto ilegible" },
    { etapa: "diseno", estadoNuevo: "EN_REVISION", nota: notaLaminas(nuevas) },
    { etapa: "diseno", estadoNuevo: "LISTO", nota: null },
  ] };
  assert.deepEqual(laminasDe(p), nuevas);
  assert.deepEqual(laminasDe({ eventos: [] }), []);
});

test("entrega: cantidad según el tipo, sin repetidas y solo imágenes de la pieza", () => {
  assert.equal(errorEntrega(urls, "CARRUSEL", 42), null);
  assert.equal(errorEntrega([urls[0]], "IMAGEN", 42), null);
  assert.match(errorEntrega(urls.slice(0, 4), "CARRUSEL", 42)!, /5 a 10 láminas \(llegaron 4\)/);
  assert.match(errorEntrega(urls, "IMAGEN", 42)!, /1 lámina/);
  assert.match(errorEntrega([...urls.slice(0, 4), urls[0]], "CARRUSEL", 42)!, /repetida/);
  assert.match(errorEntrega(urls, "CARRUSEL", 7)!, /no es una imagen PNG o JPG subida a esta pieza/);
  assert.match(errorEntrega([...urls.slice(0, 4), "https://evil.example/x.png"], "CARRUSEL", 42)!, /no es una imagen/);
});

test("ruta de la lámina en nuestro dominio", () => {
  assert.equal(rutaLamina("https://bitacora.iatalenthub.com/", 42, 3), "https://bitacora.iatalenthub.com/api/laminas/42/3");
});

// ---------- Instagram ----------
test("Instagram: una imagen es un solo contenedor con image_url y el texto", () => {
  const p = planInstagram(["https://b.com/api/laminas/42/1"], "Texto #ciencia");
  assert.deepEqual(p, { tipo: "imagen", contenedor: { image_url: "https://b.com/api/laminas/42/1", caption: "Texto #ciencia" } });
});

test("Instagram: carrusel = un contenedor por imagen con is_carousel_item y el CAROUSEL con los hijos en orden", () => {
  const img = [1, 2, 3].map((n) => `https://b.com/api/laminas/42/${n}`);
  const p = planInstagram(img, "Texto");
  assert.equal(p.tipo, "carrusel");
  if (p.tipo !== "carrusel") return;
  assert.deepEqual(p.hijos, img.map((u) => ({ image_url: u, is_carousel_item: "true" })));
  assert.ok(p.hijos.every((h) => !("caption" in h)), "el texto va solo en el contenedor padre");
  assert.deepEqual(p.padre(["11", "22", "33"]), { media_type: "CAROUSEL", children: "11,22,33", caption: "Texto" });
  assert.throws(() => p.padre(["11", "22"]), /Falta el contenedor/);
});

test("Instagram: sin láminas o con más de 10 no se arma", () => {
  assert.throws(() => planInstagram([], "x"), /No hay láminas/);
  assert.throws(() => planInstagram(Array.from({ length: 11 }, (_, i) => `https://b.com/${i}`), "x"), /hasta 10/);
});

// ---------- Facebook ----------
test("Facebook: una imagen se publica directo con su texto", () => {
  assert.deepEqual(planFacebook([urls[0]], "Texto"), { tipo: "foto", foto: { url: urls[0], caption: "Texto", published: "true" } });
});

test("Facebook: varias fotos se suben sin publicar y el post las adjunta en orden", () => {
  const p = planFacebook(urls.slice(0, 3), "Texto del post");
  assert.equal(p.tipo, "varias");
  if (p.tipo !== "varias") return;
  assert.deepEqual(p.fotos, urls.slice(0, 3).map((u) => ({ url: u, published: "false" })));
  assert.deepEqual(p.post(["101", "102", "103"]), {
    message: "Texto del post",
    "attached_media[0]": '{"media_fbid":"101"}',
    "attached_media[1]": '{"media_fbid":"102"}',
    "attached_media[2]": '{"media_fbid":"103"}',
  });
  assert.throws(() => p.post(["101"]), /Falta subir/);
  assert.throws(() => planFacebook([], "x"), /No hay láminas/);
});
