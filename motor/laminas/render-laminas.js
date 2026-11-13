#!/usr/bin/env node
/**
 * Arte final de imágenes y carruseles: una captura PNG por lámina con la plantilla laminas.html.
 *
 *   node render-laminas.js <laminas.json> [--salida salida] [--fondos carpeta] [--marca "Nombre del canal"] [--cierre "Texto del botón"] [--tipo IMAGEN|CARRUSEL]
 *
 * - Valida el guion antes de dibujar (mismas reglas que la Bitácora: 5 a 10 láminas en un carrusel, 1 en una imagen,
 *   titular de hasta 8 palabras, texto de hasta 30, primera «portada» y última «cierre»).
 * - Formato 1080×1350 por defecto; 1080×1080 si el guion lo pide.
 * - --fondos: carpeta con cuadros 3D del motor (fondo_01.png, fondo_02.jpg…) que van detrás de la lámina del mismo número.
 * - Escribe <salida>/lamina_01.png, lamina_02.png… y termina con error si algún texto no entra en la lámina.
 * Entrega: node bitacora.mjs entregar-laminas <id> salida/lamina_01.png …
 */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const opc = (n, def) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : def; };
const salida = opc("salida", "salida"), fondos = opc("fondos", null), marca = opc("marca", null), cierre = opc("cierre", null);
let tipo = opc("tipo", null);
const archivo = args[0];
if (!archivo) { console.error("Uso: node render-laminas.js <laminas.json> [--salida salida] [--fondos carpeta] [--marca nombre] [--cierre texto] [--tipo IMAGEN|CARRUSEL]"); process.exit(2); }

const palabras = (s) => String(s || "").replace(/\*/g, "").trim().split(/\s+/).filter(Boolean).length;
function validar(g, tipo) {
  const e = [], ls = Array.isArray(g.laminas) ? g.laminas : [];
  if (!g.titulo) e.push("Falta «titulo».");
  const formato = String(g.formato || "1080x1350").replace("×", "x");
  if (!["1080x1350", "1080x1080"].includes(formato)) e.push("«formato» debe ser 1080x1350 o 1080x1080.");
  if (tipo === "IMAGEN" && ls.length !== 1) e.push(`Una imagen lleva 1 lámina (hay ${ls.length}).`);
  if (tipo === "CARRUSEL" && (ls.length < 5 || ls.length > 10)) e.push(`Un carrusel lleva de 5 a 10 láminas (hay ${ls.length}).`);
  ls.forEach((l, i) => {
    const L = `Lámina ${i + 1}: `;
    if (l.n !== i + 1) e.push(`${L}«n» debe ser ${i + 1}.`);
    if (!["portada", "dato", "explicacion", "cierre"].includes(l.rol)) e.push(`${L}rol no válido (portada, dato, explicacion o cierre).`);
    if (!l.titular) e.push(`${L}falta el titular.`);
    if (!l.visual) e.push(`${L}falta «visual» (qué se ve).`);
    if (palabras(l.titular) > 8) e.push(`${L}el titular tiene ${palabras(l.titular)} palabras (máximo 8).`);
    if (palabras(l.texto) > 30) e.push(`${L}el texto tiene ${palabras(l.texto)} palabras (máximo 30).`);
    if (l.cifra != null && !/\d/.test(String(l.cifra))) e.push(`${L}la cifra va en dígitos.`);
  });
  if (tipo === "CARRUSEL" && ls.length) {
    if (ls[0].rol !== "portada") e.push("Lámina 1: la primera es el gancho (rol «portada»).");
    if (ls[ls.length - 1].rol !== "cierre") e.push(`Lámina ${ls.length}: la última es el cierre del canal (rol «cierre»).`);
  }
  return e;
}

/** @font-face de Figtree y Unbounded desde @fontsource (npm i @fontsource/figtree @fontsource/unbounded). */
function fuentes() {
  const css = [];
  for (const [familia, paquete, pesos] of [["Figtree", "figtree", [500, 600, 700]], ["Unbounded", "unbounded", [600, 700, 800]]]) {
    let dir = null;
    for (const base of [__dirname, process.cwd(), ...(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)]) {
      try { dir = path.dirname(require.resolve(`@fontsource/${paquete}/package.json`, { paths: [base] })); break; } catch { /* siguiente */ }
    }
    if (!dir) { console.warn(`Aviso: falta @fontsource/${paquete}; la lámina saldrá con otra tipografía (npm i @fontsource/${paquete}).`); continue; }
    for (const peso of pesos) for (const sub of ["latin", "latin-ext"]) {
      const f = path.join(dir, "files", `${paquete}-${sub}-${peso}-normal.woff2`);
      if (fs.existsSync(f)) css.push(`@font-face{font-family:"${familia}";font-weight:${peso};font-style:normal;src:url("${pathToFileURL(f)}") format("woff2");${sub === "latin" ? "unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" : "unicode-range:U+0100-02AF,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20CF,U+2113,U+2C60-2C7F,U+A720-A7FF"}}`);
    }
  }
  return css.join("\n");
}

(async () => {
  const guion = JSON.parse(fs.readFileSync(archivo, "utf8"));
  tipo = (tipo || (guion.laminas && guion.laminas.length === 1 ? "IMAGEN" : "CARRUSEL")).toUpperCase();
  const errores = validar(guion, tipo);
  if (errores.length) { console.error(`laminas.json no es válido:\n- ${errores.join("\n- ")}`); process.exit(1); }
  const [w, h] = String(guion.formato || "1080x1350").replace("×", "x").split("x").map(Number);
  fs.mkdirSync(salida, { recursive: true });

  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pagina.goto(pathToFileURL(path.join(__dirname, "laminas.html")).href);
  await pagina.addStyleTag({ content: fuentes() });
  const hechas = [], desbordes = [];
  for (let i = 0; i < guion.laminas.length; i++) {
    const nn = String(i + 1).padStart(2, "0");
    const fondo = fondos && ["png", "jpg", "jpeg"].map((x) => path.join(fondos, `fondo_${nn}.${x}`)).find((f) => fs.existsSync(f));
    const r = await pagina.evaluate(([g, k, o]) => window.pintar(g, k, o), [guion, i, { fondo: fondo ? pathToFileURL(path.resolve(fondo)).href : null, marca, cierre }]);
    if (r.desborda) desbordes.push(i + 1);
    const destino = path.join(salida, `lamina_${nn}.png`);
    await pagina.screenshot({ path: destino, type: "png", clip: { x: 0, y: 0, width: w, height: h } });
    hechas.push(destino);
    console.log(`✓ ${destino}${fondo ? ` (fondo ${path.basename(fondo)})` : ""}`);
  }
  await navegador.close();
  if (desbordes.length) { console.error(`El texto no entra en la${desbordes.length > 1 ? "s" : ""} lámina${desbordes.length > 1 ? "s" : ""} ${desbordes.join(", ")}: acorta el titular o el texto.`); process.exit(1); }
  console.log(`${hechas.length} lámina${hechas.length > 1 ? "s" : ""} de ${w}×${h}. Revisa la hoja de contacto y entrega:\nnode bitacora.mjs entregar-laminas <id> ${hechas.join(" ")}`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
