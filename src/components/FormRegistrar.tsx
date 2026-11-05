"use client";
import { useActionState, useMemo, useState } from "react";
import type { Estado } from "@prisma/client";
import { accionRegistrar, type Res } from "@/app/(app)/acciones";

export type PiezaForm = {
  id: number; label: string; actual: string;
  etapas: { k: string; n: string; s: Estado; sN: string; quien: string; last: string }[];
  faltan: { k: string; n: string }[]; yaPublicada: string;
  ultimos: { id: number; when: string; s: Estado; head: string; meta: string; nota: string; enlace: string }[];
};

const ESTADOS: [Estado, string][] = [["EN_CURSO", "En curso"], ["EN_REVISION", "En revisión"], ["LISTO", "Listo"], ["RECHAZADO", "Rechazado"]];
const cls = (s: string) => "s-" + s.replace(/ /g, "-");
const NOMBRE: Record<Estado, string> = { PENDIENTE: "Pendiente", EN_CURSO: "En curso", EN_REVISION: "En revisión", LISTO: "Listo", RECHAZADO: "Rechazado" };

export function FormRegistrar({ piezas, inicial, ahora, zona }: { piezas: PiezaForm[]; inicial: number; ahora: string; zona: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionRegistrar, null);
  const [pid, setPid] = useState(inicial);
  const p = useMemo(() => piezas.find((x) => x.id === pid) ?? piezas[0], [piezas, pid]);
  const [etapa, setEtapa] = useState(p.actual);
  const et = p.etapas.find((e) => e.k === etapa) ?? p.etapas[0];
  const pub = et.k === "publica";
  const opciones = ESTADOS.filter(([k]) => k !== et.s);

  return (
    <div className="grid2">
      <form className="panel" action={action} key={`${pid}-${etapa}`}>
        {res?.ok && <p className="ok" role="status">{res.ok}</p>}
        <div className="field"><label htmlFor="f-pieza">Pieza</label>
          <select id="f-pieza" name="pieza" value={pid} onChange={(e) => { const n = Number(e.target.value); setPid(n); setEtapa(piezas.find((x) => x.id === n)!.actual); }}>
            {piezas.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select></div>
        <div className="field"><label htmlFor="f-etapa">Etapa</label>
          <select id="f-etapa" name="etapa" value={et.k} onChange={(e) => setEtapa(e.target.value)}>
            {p.etapas.map((e) => <option key={e.k} value={e.k}>{e.n} · {e.sN}</option>)}
          </select>
          <span className="hint">Estado actual: {et.sN}{et.last ? ` (${et.last})` : ""}. Le corresponde a: {et.quien}.</span></div>
        {pub ? (
          <div className="field"><label htmlFor="f-red">Red donde se publicó</label>
            <select id="f-red" name="red" disabled={!p.faltan.length}>
              {p.faltan.length ? p.faltan.map((r) => <option key={r.k} value={r.k}>{r.n}</option>) : <option value="">Ya se publicó en todas las redes</option>}
            </select>
            <span className="hint">{p.yaPublicada ? `Ya publicada en: ${p.yaPublicada}` : "Todavía no se publicó en ninguna red."}</span></div>
        ) : null}
        {pub ? (
          <div className="field"><label htmlFor="f-cuando">Fecha y hora en que se publicó ({zona})</label>
            <input id="f-cuando" name="publicadoEn" type="datetime-local" defaultValue={ahora} max={ahora} required disabled={!p.faltan.length} />
            <span className="hint">Si la publicaste antes, cambia la hora. La hora en que la registras se guarda aparte.</span></div>
        ) : (
          <div className="field"><span className="lbl" id="lbl-estado">Nuevo estado</span>
            <div className="states" role="radiogroup" aria-labelledby="lbl-estado">
              {opciones.map(([k, n], i) => (
                <span key={k}><input type="radio" name="estado" id={`st-${k}`} value={k} defaultChecked={i === 0} />
                  <label htmlFor={`st-${k}`} className={cls(n)}><span className="dot" />{n}</label></span>
              ))}
            </div></div>
        )}
        <div className="field"><label htmlFor="f-enlace">{pub ? "Enlace de la publicación" : "Enlace de Drive (evidencia)"}</label>
          <input id="f-enlace" name="enlace" type="url" placeholder={pub ? "https://www.instagram.com/p/…" : "https://drive.google.com/drive/folders/…"} />
          <span className="hint">{pub ? "Obligatorio: el enlace de la publicación en esa red." : "Obligatorio para marcar «Listo»."}</span></div>
        <div className="field"><label htmlFor="f-nota">Nota</label>
          <textarea id="f-nota" name="nota" rows={3} placeholder="Qué se hizo o qué falta. Obligatoria si rechazas." /></div>
        {res?.error && <p className="err" role="alert">{res.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Registrando…" : pub ? "Registrar publicación" : "Registrar avance"}</button>
      </form>
      <div className="panel" style={{ minWidth: 0 }}>
        <h2>Últimos movimientos de esta pieza</h2>
        <ul className="timeline">
          {p.ultimos.length ? p.ultimos.map((ev) => (
            <li key={ev.id} className={cls(NOMBRE[ev.s])}><div className="when">{ev.when}</div><div className="rail"><i /></div>
              <div><div className="ev-head">{ev.head}</div><div className="ev-meta">{ev.meta}</div>
                {ev.nota && <div className="ev-note">{ev.nota}</div>}
                {ev.enlace && <a className="ev-link" href={ev.enlace} target="_blank" rel="noopener noreferrer">{ev.enlace.replace("https://", "")}</a>}</div></li>
          )) : <li className="empty" style={{ display: "block" }}>Todavía no hay movimientos.</li>}
        </ul>
      </div>
    </div>
  );
}
