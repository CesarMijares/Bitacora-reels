"use client";
import { useActionState, useState } from "react";
import { accionPiezaDesdeViral } from "@/app/(app)/virales/acciones";
import type { Res } from "@/app/(app)/acciones";
import type { Analisis } from "@/lib/viral";

/** Elige el espacio y convierte el viral en una pieza con la idea ya aprobada. */
export function FormConvertir({ id, adaptaciones, espacios, inicial }: { id: number; adaptaciones: Analisis["adaptaciones"]; espacios: Record<number, string>; inicial: number }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionPiezaDesdeViral, null);
  const validas = adaptaciones.filter((a) => espacios[a.espacioId]);
  const [sel, setSel] = useState(validas.some((a) => a.espacioId === inicial) ? inicial : validas[0]?.espacioId);
  const a = validas.find((x) => x.espacioId === sel);
  if (!validas.length) return <p className="hint">El análisis no tiene adaptaciones para los espacios activos.</p>;
  return (
    <form action={action} className="vir-convertir">
      <input type="hidden" name="id" value={id} />
      <div className="checks" role="radiogroup" aria-label="Espacio">
        {validas.map((x) => (
          <span key={x.espacioId}>
            <input type="radio" name="espacioId" id={`vc-${x.espacioId}`} value={x.espacioId} checked={sel === x.espacioId} onChange={() => setSel(x.espacioId)} />
            <label htmlFor={`vc-${x.espacioId}`}>{espacios[x.espacioId]}</label>
          </span>
        ))}
      </div>
      {a && (
        <dl className="kv vir-adapt">
          <dt>Título</dt><dd><b>{a.titulo}</b></dd>
          <dt>Gancho nuevo</dt><dd>{a.gancho}</dd>
          <dt>Estructura</dt><dd>{a.estructura}</dd>
          <dt>Formato</dt><dd>{a.formato ?? "Dato curioso"} · {a.duracionSeg ?? 90} s</dd>
          {a.motivo && <><dt>Por qué</dt><dd>{a.motivo}</dd></>}
        </dl>
      )}
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <button className="btn" type="submit" disabled={pending || !a}>{pending ? "Creando…" : "Crear pieza con la idea aprobada"}</button>
      <p className="hint">Entra al calendario del espacio en el primer día libre. Claude escribe el guion en su próxima ronda y te llega a «Por aprobar».</p>
    </form>
  );
}
