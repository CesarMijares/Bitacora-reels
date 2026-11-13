"use client";
import { useActionState } from "react";
import { accionCerrarPrueba, accionProbarHorario } from "@/app/(app)/rendimiento/acciones";
import type { Res } from "@/app/(app)/acciones";

/** Botón del aviso: un socio confirma probar el horario propuesto durante 2 semanas. */
export function FormProbarHorario({ espacioId, flojo, propuesto }: { espacioId: number; flojo: string; propuesto: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionProbarHorario, null);
  return (
    <form action={action} className="rend-form">
      <input type="hidden" name="espacio" value={espacioId} /><input type="hidden" name="flojo" value={flojo} /><input type="hidden" name="propuesto" value={propuesto} />
      <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : `Probar ${propuesto} durante 2 semanas`}</button>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok-mini" role="status">{res.ok}</p>}
    </form>
  );
}

/** Cierre de la prueba: quedarse con el horario nuevo o volver al anterior. */
export function FormCerrarPrueba({ espacioId, flojo, propuesto, lista }: { espacioId: number; flojo: string; propuesto: string; lista: boolean }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionCerrarPrueba, null);
  return (
    <form action={action} className="rend-form">
      <input type="hidden" name="espacio" value={espacioId} />
      {lista && <button className="btn" type="submit" name="que" value="quedarse" disabled={pending}>Quedarse con {propuesto}</button>}
      <button className="btn ghost" type="submit" name="que" value="volver" disabled={pending}>{lista ? `Volver a ${flojo}` : `Cancelar la prueba y volver a ${flojo}`}</button>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok-mini" role="status">{res.ok}</p>}
    </form>
  );
}
