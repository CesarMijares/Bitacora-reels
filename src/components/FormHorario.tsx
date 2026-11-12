"use client";
import { useActionState, useState } from "react";
import { accionHorario, type Res } from "@/app/(app)/acciones";

/** Hora de publicación de la pieza: día y horario del espacio (u otra hora), «Siguiente hueco libre» o quitar la hora. */
export function FormHorario({ piezaId, dia, hora, horarios, tieneHora, zona }: { piezaId: number; dia: string; hora: string; horarios: string[]; tieneHora: boolean; zona: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionHorario, null);
  const [horario, setHorario] = useState(horarios.includes(hora) ? hora : hora ? "otra" : horarios[0]);
  return (
    <form action={action} className="horario-form">
      <input type="hidden" name="pieza" value={piezaId} />
      <div className="row2">
        <div className="field"><label htmlFor="h-dia">Día</label>
          <input id="h-dia" name="dia" type="date" defaultValue={dia} required /></div>
        <div className="field"><label htmlFor="h-horario">Horario</label>
          <select id="h-horario" name="horario" value={horario} onChange={(e) => setHorario(e.target.value)}>
            {horarios.map((h) => <option key={h} value={h}>{h}</option>)}
            <option value="otra">Otra hora…</option>
          </select></div>
      </div>
      {horario === "otra" && (
        <div className="field"><label htmlFor="h-otra">Otra hora</label>
          <input id="h-otra" name="otra" type="time" defaultValue={hora} required /></div>
      )}
      <span className="hint">Horas en {zona}.</span>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <div className="horario-btns">
        <button className="btn" type="submit" name="que" value="guardar" disabled={pending}>{pending ? "Guardando…" : "Guardar hora"}</button>
        <button className="btn ghost" type="submit" name="que" value="siguiente" formNoValidate disabled={pending}>Siguiente hueco libre</button>
        {tieneHora && <button className="btn-mini" type="submit" name="que" value="quitar" formNoValidate disabled={pending}>Quitar la hora</button>}
      </div>
    </form>
  );
}
