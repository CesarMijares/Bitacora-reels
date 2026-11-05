"use client";
import { useActionState, useState } from "react";
import type { Red } from "@prisma/client";
import { accionCorregirPub, type Res } from "@/app/(app)/acciones";

export type PubForm = { red: Red; nombre: string; enlace: string; cuando: string; resumen: string };

export function FormCorregir({ piezaId, pubs, inicial, ahora, zona }: { piezaId: number; pubs: PubForm[]; inicial: Red; ahora: string; zona: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionCorregirPub, null);
  const [red, setRed] = useState<Red>(inicial);
  const p = pubs.find((x) => x.red === red) ?? pubs[0];
  return (
    <form className="panel" action={action} style={{ maxWidth: 640 }}>
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <input type="hidden" name="pieza" value={piezaId} />
      <div className="field"><label htmlFor="c-red">Red</label>
        <select id="c-red" name="red" value={red} onChange={(e) => setRed(e.target.value as Red)}>
          {pubs.map((x) => <option key={x.red} value={x.red}>{x.nombre}</option>)}
        </select>
        <span className="hint">{p.resumen}</span></div>
      <div key={red}>
        <div className="field"><label htmlFor="c-enlace">Enlace correcto</label>
          <input id="c-enlace" name="enlace" type="url" required defaultValue={p.enlace} />
          <span className="hint">Enlace actual: {p.enlace.replace("https://", "")}</span></div>
        <div className="field"><label htmlFor="c-cuando">Fecha y hora en que se publicó ({zona})</label>
          <input id="c-cuando" name="publicadoEn" type="datetime-local" defaultValue={p.cuando} max={ahora} required />
          <span className="hint">Cámbiala solo si la hora registrada estaba mal.</span></div>
      </div>
      <div className="field"><label htmlFor="c-nota">Motivo de la corrección</label>
        <textarea id="c-nota" name="nota" rows={3} required minLength={5} placeholder="Ej.: se pegó el enlace del borrador; este es el de la publicación." /></div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar corrección"}</button>
    </form>
  );
}
