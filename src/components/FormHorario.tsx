"use client";
import { useActionState, useState } from "react";
import { accionHorario, type Res } from "@/app/(app)/acciones";

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const aMin = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const sumarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const diaTexto = (dia: string) => { const d = new Date(`${dia}T00:00:00Z`); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };
/** Minutos desde el día `base` (para comparar horas de días distintos). */
const desde = (base: string, dia: string, h: string) => Math.round((Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${base}T00:00:00Z`)) / 60e3) + aMin(h);

/**
 * Hora de publicación de la pieza: día y horario del espacio (u otra hora), «Siguiente hueco libre» o quitar la hora.
 * Si se elige una hora fuera de los horarios del espacio avisa que a esa hora no corre la publicación automática y
 * ofrece el horario más cercano o guardarla igual (para publicarla a mano).
 */
export function FormHorario({ piezaId, dia, hora, horarios, tieneHora, zona, hoy, ahora }: {
  piezaId: number; dia: string; hora: string; horarios: string[]; tieneHora: boolean; zona: string;
  /** Día y hora de ahora en la zona del espacio («AAAA-MM-DD», «HH:MM»). */ hoy: string; ahora: string;
}) {
  const [res, action, pending] = useActionState<Res, FormData>(accionHorario, null);
  const [horario, setHorario] = useState(horarios.includes(hora) ? hora : hora ? "otra" : horarios[0]);
  const [diaSel, setDiaSel] = useState(dia);
  const [otra, setOtra] = useState(horarios.includes(hora) ? "" : hora);

  const fuera = horario === "otra" && /^\d{2}:\d{2}$/.test(otra) && !horarios.includes(otra) && /^\d{4}-\d{2}-\d{2}$/.test(diaSel);
  let cercano: { dia: string; hora: string } | null = null;
  let vuelta: { dia: string; hora: string } | null = null;
  if (fuera) {
    const minimo = aMin(ahora) + 15; // como en el servidor: al menos 15 minutos en el futuro
    const objetivo = desde(hoy, diaSel, otra);
    for (const d of [sumarDias(diaSel, -1), diaSel, sumarDias(diaSel, 1)]) {
      for (const h of horarios) {
        const m = desde(hoy, d, h);
        if (m < minimo) continue;
        if (!cercano || Math.abs(m - objetivo) < Math.abs(desde(hoy, cercano.dia, cercano.hora) - objetivo)) cercano = { dia: d, hora: h };
        if (m >= objetivo && (!vuelta || m < desde(hoy, vuelta.dia, vuelta.hora))) vuelta = { dia: d, hora: h };
      }
    }
  }

  return (
    <form action={action} className="horario-form">
      <input type="hidden" name="pieza" value={piezaId} />
      {fuera && <input type="hidden" name="fuera" value="1" />}
      <div className="row2">
        <div className="field"><label htmlFor="h-dia">Día</label>
          <input id="h-dia" name="dia" type="date" value={diaSel} onChange={(e) => setDiaSel(e.target.value)} required /></div>
        <div className="field"><label htmlFor="h-horario">Horario</label>
          <select id="h-horario" name="horario" value={horario} onChange={(e) => setHorario(e.target.value)}>
            {horarios.map((h) => <option key={h} value={h}>{h}</option>)}
            <option value="otra">Otra hora…</option>
          </select></div>
      </div>
      {horario === "otra" && (
        <div className="field"><label htmlFor="h-otra">Otra hora</label>
          <input id="h-otra" name="otra" type="time" value={otra} onChange={(e) => setOtra(e.target.value)} required /></div>
      )}
      <span className="hint">Horas en {zona}. La publicación automática corre en los horarios del espacio: {horarios.join(" · ")}.</span>
      {fuera && (
        <div className="horario-fuera" role="alert">
          <p><b>A las {otra} no corre la publicación automática.</b> Solo publica en los horarios del espacio ({horarios.join(", ")}).
            {vuelta ? <> Si la dejas así, saldría sola en la siguiente vuelta: el <b>{diaTexto(vuelta.dia)} a las {vuelta.hora}</b>, salvo que la publiques tú a mano antes y la registres.</> : null}</p>
          <div className="horario-btns">
            {cercano && (
              <button className="btn" type="button" onClick={() => { setDiaSel(cercano!.dia); setHorario(cercano!.hora); }}>
                Usar el horario más cercano: {cercano.dia === diaSel ? "" : `${diaTexto(cercano.dia)} · `}{cercano.hora}
              </button>
            )}
            <button className="btn ghost" type="submit" name="que" value="guardar" disabled={pending}>Guardar {otra} igual (la publico a mano)</button>
          </div>
        </div>
      )}
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <div className="horario-btns">
        {!fuera && <button className="btn" type="submit" name="que" value="guardar" disabled={pending}>{pending ? "Guardando…" : "Guardar hora"}</button>}
        <button className="btn ghost" type="submit" name="que" value="siguiente" formNoValidate disabled={pending}>Siguiente hueco libre</button>
        {tieneHora && <button className="btn-mini" type="submit" name="que" value="quitar" formNoValidate disabled={pending}>Quitar la hora</button>}
      </div>
    </form>
  );
}
