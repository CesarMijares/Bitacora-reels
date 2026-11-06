"use client";
import { useActionState } from "react";
import { accionTextos, type Res } from "@/app/(app)/acciones";

export type TextosForm = { INSTAGRAM: string; FACEBOOK: string; TIKTOK: string; YT_TITULO: string; YT_DESC: string };

/** Textos que se publican en cada red. La publicación automática los usa tal cual. */
export function FormTextos({ piezaId, t, redes }: { piezaId: number; t: TextosForm; redes: string[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionTextos, null);
  const campo = (k: keyof TextosForm, n: string, filas = 4, max?: number) => (
    <div className="field"><label htmlFor={`tx-${k}`}>{n}</label>
      <textarea id={`tx-${k}`} name={k} rows={filas} defaultValue={t[k]} maxLength={max} /></div>
  );
  return (
    <form action={action}>
      <input type="hidden" name="pieza" value={piezaId} />
      {redes.includes("INSTAGRAM") && campo("INSTAGRAM", "Instagram", 4, 2200)}
      {redes.includes("TIKTOK") && campo("TIKTOK", "TikTok (se sube a mano)", 3, 2200)}
      {redes.includes("FACEBOOK") && campo("FACEBOOK", "Facebook", 3)}
      {redes.includes("YOUTUBE") && <>{campo("YT_TITULO", "YouTube · título (máx. 100)", 1, 100)}{campo("YT_DESC", "YouTube · descripción", 3)}</>}
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <button className="btn ghost" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar textos"}</button>
    </form>
  );
}
