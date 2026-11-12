"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { accionCrearViral } from "@/app/(app)/virales/acciones";
import { MAX_MB, ORIGENES } from "@/lib/viral";

const slug = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "viral";

/** Lee la duración del video en el navegador antes de subirlo. */
const duracion = (f: File) => new Promise<number | undefined>((ok) => {
  const v = document.createElement("video"), url = URL.createObjectURL(f);
  v.preload = "metadata";
  v.onloadedmetadata = () => { URL.revokeObjectURL(url); ok(Number.isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : undefined); };
  v.onerror = () => { URL.revokeObjectURL(url); ok(undefined); };
  v.src = url;
});

export function FormViral({ espacios, activo }: { espacios: { id: number; nombre: string }[]; activo: number }) {
  const router = useRouter();
  const archivo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [progreso, setProgreso] = useState<number | null>(null);
  const [nombre, setNombre] = useState("");

  async function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError("");
    const f = archivo.current?.files?.[0];
    if (!f) return setError("Elige el video que quieres analizar.");
    if (!/\.(mp4|mov)$/i.test(f.name) && !["video/mp4", "video/quicktime"].includes(f.type)) return setError("El video debe ser MP4 o MOV.");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`El video pesa más de ${MAX_MB} MB.`);
    const datos = new FormData(ev.currentTarget);
    try {
      setProgreso(0);
      const seg = await duracion(f);
      const ext = /\.mov$/i.test(f.name) || f.type === "video/quicktime" ? "mov" : "mp4";
      const b = await upload(`virales/${slug(f.name)}.${ext}`, f, {
        access: "public", handleUploadUrl: "/api/virales/subir", contentType: ext === "mov" ? "video/quicktime" : "video/mp4",
        onUploadProgress: (p) => setProgreso(Math.round(p.percentage)),
      });
      const r = await accionCrearViral({
        videoUrl: b.url, titulo: datos.get("titulo"), origen: datos.get("origen") || undefined, vistas: datos.get("vistas"),
        nota: datos.get("nota"), espacioId: datos.get("espacioId"), duracionSeg: seg,
      });
      if (r.error || !r.id) { setProgreso(null); return setError(r.error ?? "No se pudo registrar el video."); }
      router.push(`/virales/${r.id}`);
    } catch (e) {
      setProgreso(null);
      setError((e as Error).message || "No se pudo subir el video.");
    }
  }

  const subiendo = progreso !== null;
  return (
    <form className="panel vir-form" onSubmit={enviar}>
      <h2>Subir un viral</h2>
      <label className="vir-zona" htmlFor="v-archivo">
        <input id="v-archivo" ref={archivo} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" disabled={subiendo}
          onChange={(e) => setNombre(e.target.files?.[0]?.name ?? "")} />
        <b>{nombre || "Elige el video (MP4 o MOV)"}</b>
        <small>{nombre ? "Toca para cambiarlo" : `Hasta ${MAX_MB} MB. Descárgalo tú de tu biblioteca o de quien te dio permiso.`}</small>
      </label>
      <div className="field"><label htmlFor="v-titulo">Título para reconocerlo</label><input id="v-titulo" name="titulo" placeholder="Ej.: Bajada al fondo del océano" required disabled={subiendo} /></div>
      <div className="row2">
        <div className="field"><label htmlFor="v-origen">Red de origen</label>
          <select id="v-origen" name="origen" defaultValue="" disabled={subiendo}><option value="">No sé</option>{ORIGENES.map((o) => <option key={o}>{o}</option>)}</select></div>
        <div className="field"><label htmlFor="v-vistas">Vistas del original</label><input id="v-vistas" name="vistas" placeholder="Ej.: 4,2 M" disabled={subiendo} /></div>
      </div>
      <div className="field"><label htmlFor="v-espacio">Espacio de destino</label>
        <select id="v-espacio" name="espacioId" defaultValue={activo} disabled={subiendo}>{espacios.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
        <span className="hint">El análisis propone una adaptación para cada espacio; este es el principal.</span></div>
      <div className="field"><label htmlFor="v-nota">Qué te llamó la atención (opcional)</label><textarea id="v-nota" name="nota" rows={2} disabled={subiendo} placeholder="Ej.: el contador de profundidad y el final en bucle" /></div>
      {subiendo && <div className="vir-progreso" role="progressbar" aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100} aria-label="Subiendo el video"><i style={{ width: `${progreso}%` }} /><span>{progreso < 100 ? `Subiendo… ${progreso} %` : "Registrando…"}</span></div>}
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={subiendo}>{subiendo ? "Subiendo…" : "Subir y analizar"}</button>
      <p className="hint">Claude revisa cada hora si hay videos nuevos: en menos de una hora tienes el análisis.</p>
    </form>
  );
}
