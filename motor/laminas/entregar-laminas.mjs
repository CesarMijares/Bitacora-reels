#!/usr/bin/env node
/**
 * Entrega del arte final de una imagen o un carrusel a la Bitácora:
 *
 *   node entregar-laminas.mjs <id> salida/lamina_01.png salida/lamina_02.png … [--nota "qué revisar"]
 *   (desde bitacora.mjs: el comando `entregar-laminas` llama a `entregarLaminas(id, archivos, nota)` de este archivo)
 *
 * Sube cada imagen a Vercel Blob (POST /api/subidas da el permiso) y llama a POST /api/piezas/<id>/laminas con las
 * direcciones en orden. La etapa «Arte final» queda En revisión, con la galería en la ficha y en «Por aprobar».
 * Usa BITACORA_URL y BITACORA_TOKEN del entorno. Nunca imprime el token.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const api = async (ruta, cuerpo) => {
  const { BITACORA_URL, BITACORA_TOKEN } = process.env;
  if (!BITACORA_URL || !BITACORA_TOKEN) throw new Error("Faltan BITACORA_URL o BITACORA_TOKEN en el entorno.");
  const r = await fetch(`${BITACORA_URL.replace(/\/$/, "")}${ruta}`, { method: "POST", headers: { Authorization: `Bearer ${BITACORA_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${ruta}: ${j.error ?? r.status}`);
  return j;
};

export async function entregarLaminas(id, archivos, nota) {
  if (!Number.isInteger(id) || !archivos.length) throw new Error("Uso: entregar-laminas <id> lamina_01.png [lamina_02.png …] [--nota \"…\"]");
  const mal = archivos.find((a) => !/^[a-z0-9_-]{1,60}\.(png|jpg)$/i.test(path.basename(a)));
  if (mal) throw new Error(`Nombre de archivo no válido: ${mal} (usa lamina_01.png, lamina_02.png…).`);
  const { put } = await import("@vercel/blob/client").catch(() => { throw new Error("Falta el paquete @vercel/blob (npm i @vercel/blob)."); });
  const urls = [];
  for (const a of archivos) { // en orden: la primera es la portada
    const permiso = await api("/api/subidas", { piezaId: id, archivo: path.basename(a) });
    const blob = await put(permiso.pathname, await readFile(a), { access: "public", token: permiso.token, contentType: permiso.contentType });
    urls.push(blob.url);
    console.log(`↑ ${path.basename(a)}`);
  }
  const r = await api(`/api/piezas/${id}/laminas`, { urls, ...(nota ? { nota } : {}) });
  console.log(r.mensaje ?? `Arte final entregado: ${urls.length} láminas En revisión.`);
  return { ...r, urls };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), i = args.indexOf("--nota");
  const nota = i >= 0 ? args.splice(i, 2)[1] : undefined;
  entregarLaminas(Number(args[0]), args.slice(1), nota).catch((e) => { console.error(e.message); process.exit(1); });
}
