"use client";
import { useActionState } from "react";
import { accionPausarRed } from "@/app/(app)/espacios/acciones";
import type { Res } from "@/app/(app)/acciones";
import { RedIcono } from "@/components/RedIcono";
import type { Red } from "@prisma/client";

type Pausada = { red: Red; nombre: string; motivo: string; desde: string; por: string };

function Reactivar({ espacioId, p }: { espacioId: number; p: Pausada }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionPausarRed, null);
  return (
    <form action={action} className="pausa-item">
      <input type="hidden" name="id" value={espacioId} />
      <input type="hidden" name="red" value={p.red} />
      <input type="hidden" name="que" value="reactivar" />
      <div className="pausa-cab"><RedIcono red={p.red} size={16} /><b>{p.nombre}</b><span className="tag tag-pausa">En pausa</span></div>
      <p className="hint">{p.motivo} · desde el {p.desde} · {p.por}</p>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok-mini" role="status">{res.ok}</p>}
      <button className="btn-mini" type="submit" disabled={pending}>{pending ? "Reactivando…" : "Reactivar"}</button>
    </form>
  );
}

/** Redes en pausa del espacio: la publicación automática no las usa y se quitan de las piezas sin publicar en ellas. */
export function FormPausarRed({ espacioId, pausadas, disponibles }: { espacioId: number; pausadas: Pausada[]; disponibles: { red: Red; nombre: string }[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionPausarRed, null);
  return (
    <div className="pausa">
      {pausadas.map((p) => <Reactivar key={p.red} espacioId={espacioId} p={p} />)}
      {disponibles.length > 0 && (
        <form action={action} className="pausa-form">
          <input type="hidden" name="id" value={espacioId} />
          <input type="hidden" name="que" value="pausar" />
          <div className="field"><label htmlFor="pr-red">Red</label>
            <select id="pr-red" name="red" defaultValue="">
              <option value="" disabled>Elige la red</option>
              {disponibles.map((d) => <option key={d.red} value={d.red}>{d.nombre}</option>)}
            </select></div>
          <div className="field"><label htmlFor="pr-motivo">Motivo</label>
            <input id="pr-motivo" name="motivo" placeholder="Ej.: cuenta inhabilitada por Meta el 22 nov" maxLength={300} /></div>
          {res?.error && <p className="err" role="alert">{res.error}</p>}
          {res?.ok && <p className="ok-mini" role="status">{res.ok}</p>}
          <button className="btn ghost" type="submit" disabled={pending}>{pending ? "Pausando…" : "Pausar esta red"}</button>
          <p className="hint">Se quita de las piezas del espacio que todavía no se publicaron en esa red (queda en el historial de cada una) y la publicación automática deja de usarla.</p>
        </form>
      )}
    </div>
  );
}
