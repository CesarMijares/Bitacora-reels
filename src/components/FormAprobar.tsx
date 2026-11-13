"use client";
import { useActionState, useState } from "react";
import { accionAprobar, accionAprobarIdeas, type Res } from "@/app/(app)/acciones";

/** Motivos rápidos según la etapa: al tocarlos se agregan a la nota. */
const MOTIVOS: Record<string, string[]> = {
  idea: ["Gancho débil", "Otro tema", "Ya lo publicamos", "Poco visual"],
  guion: ["Gancho débil", "Cifra dudosa", "Muy largo", "Cambiar tono"],
  texto: ["Gancho débil", "Cifra dudosa", "Muy largo", "Cambiar tono"],
  voz: ["Pronunciación", "Ritmo", "Volumen", "Cambiar tono"],
  video: ["Subtítulos", "Sincronía con la voz", "Encuadre", "Muy largo"],
  diseno: ["Texto ilegible", "Colores", "Cifra dudosa", "Composición"],
  arte: ["Texto ilegible", "Cifra dudosa", "Colores", "Orden de las láminas"],
};
const GENERICOS = ["Gancho débil", "Cifra dudosa", "Muy largo", "Cambiar tono", "Otro tema"];

/** Aprobar o rechazar una etapa En revisión, con motivos rápidos. Si no hay enlace del entregable, lo pide. */
export function FormAprobar({ piezaId, etapa, etapaN, pideEnlace }: { piezaId: number; etapa: string; etapaN: string; pideEnlace: boolean }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionAprobar, null);
  const [nota, setNota] = useState("");
  const [motivos, setMotivos] = useState<string[]>([]);
  const lista = MOTIVOS[etapa] ?? GENERICOS;

  const alternar = (m: string) => {
    const quitar = motivos.includes(m);
    const nuevos = quitar ? motivos.filter((x) => x !== m) : [...motivos, m];
    setMotivos(nuevos);
    // La nota empieza con los motivos elegidos; lo que el socio escribe después se conserva.
    const resto = nota.replace(/^Motivos?: [^\n]*\n?/, "");
    setNota(nuevos.length ? `${nuevos.length > 1 ? "Motivos" : "Motivo"}: ${nuevos.join(", ")}\n${resto}` : resto);
  };

  return (
    <form action={action} className="decision">
      <input type="hidden" name="pieza" value={piezaId} />
      <input type="hidden" name="etapa" value={etapa} />
      {pideEnlace && (
        <div className="campo">
          <label className="lbl" htmlFor={`a-enl-${piezaId}`}>Enlace de Drive del entregable</label>
          <input id={`a-enl-${piezaId}`} name="enlace" type="url" placeholder="https://drive.google.com/…" />
        </div>
      )}
      <div className="campo">
        <span className="lbl" id={`a-mot-${piezaId}`}>Motivos rápidos</span>
        <div className="motivos" role="group" aria-labelledby={`a-mot-${piezaId}`}>
          {lista.map((m) => (
            <button key={m} type="button" className={`motivo${motivos.includes(m) ? " on" : ""}`} aria-pressed={motivos.includes(m)} onClick={() => alternar(m)}>{m}</button>
          ))}
        </div>
      </div>
      <div className="campo">
        <label className="lbl" htmlFor={`a-nota-${piezaId}`}>Nota</label>
        <textarea id={`a-nota-${piezaId}`} name="nota" rows={4} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Obligatoria si rechazas: qué hay que corregir" />
      </div>
      <div className="decision-barra">
        <button className="btn btn-rech" type="submit" name="decision" value="rechazar" disabled={pending}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          Rechazar
        </button>
        <button className="btn btn-ok" type="submit" name="decision" value="aprobar" disabled={pending}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          {pending ? "Guardando…" : `Aprobar ${etapaN.toLowerCase()}`}
        </button>
      </div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status" style={{ margin: 0 }}>{res.ok}</p>}
    </form>
  );
}

/** Botón para aprobar todas las ideas de la lista. */
export function FormAprobarIdeas({ ids }: { ids: number[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionAprobarIdeas, null);
  if (!ids.length) return null;
  return (
    <form action={action} className="ideas-lote">
      {ids.map((id) => <input key={id} type="hidden" name="ids" value={id} />)}
      <button className="btn btn-ok" type="submit" disabled={pending}>{pending ? "Aprobando…" : `Aprobar las ${ids.length} ideas`}</button>
      <span className="hint">O revísalas una por una en la cola.</span>
      {res?.error && <p className="err" role="alert" style={{ flexBasis: "100%" }}>{res.error}</p>}
      {res?.ok && <p className="ok" role="status" style={{ flexBasis: "100%", margin: 0 }}>{res.ok}</p>}
    </form>
  );
}
