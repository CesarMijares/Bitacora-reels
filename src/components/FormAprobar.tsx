"use client";
import { useActionState } from "react";
import { accionAprobar, accionAprobarIdeas, type Res } from "@/app/(app)/acciones";

/** Aprobar o rechazar una etapa En revisión. Si no hay enlace del entregable, lo pide. */
export function FormAprobar({ piezaId, etapa, etapaN, pideEnlace }: { piezaId: number; etapa: string; etapaN: string; pideEnlace: boolean }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionAprobar, null);
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input type="hidden" name="pieza" value={piezaId} />
      <input type="hidden" name="etapa" value={etapa} />
      {pideEnlace && (
        <><label className="lbl" htmlFor={`a-enl-${piezaId}`}>Enlace de Drive del entregable</label>
          <input id={`a-enl-${piezaId}`} name="enlace" type="url" placeholder="https://drive.google.com/…" /></>
      )}
      <label className="sr-only" htmlFor={`a-nota-${piezaId}`}>Nota</label>
      <textarea id={`a-nota-${piezaId}`} name="nota" rows={2} placeholder="Nota (obligatoria si rechazas: qué hay que corregir)" />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" type="submit" name="decision" value="aprobar" disabled={pending}>Aprobar {etapaN.toLowerCase()}</button>
        <button className="btn ghost" type="submit" name="decision" value="rechazar" disabled={pending} style={{ color: "var(--st-rech)" }}>Rechazar</button>
      </div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status" style={{ margin: 0 }}>{res.ok}</p>}
    </form>
  );
}

/** Botón para aprobar todas las ideas de la lista. */
export function FormAprobarIdeas({ ids }: { ids: number[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionAprobarIdeas, null);
  return (
    <form action={action} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      {ids.map((id) => <input key={id} type="hidden" name="ids" value={id} />)}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Aprobando…" : `Aprobar las ${ids.length} ideas`}</button>
      <span className="hint">O apruébalas o recházalas una por una abajo.</span>
      {res?.error && <p className="err" role="alert" style={{ flexBasis: "100%" }}>{res.error}</p>}
      {res?.ok && <p className="ok" role="status" style={{ flexBasis: "100%", margin: 0 }}>{res.ok}</p>}
    </form>
  );
}
