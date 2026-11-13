"use client";
import { useActionState } from "react";
import { accionDesconectarTikTok } from "@/app/(app)/espacios/acciones";
import type { Res } from "@/app/(app)/acciones";

/** Botón «Desconectar» de la cuenta de TikTok del espacio. */
export function FormDesconectarTikTok({ espacioId }: { espacioId: number }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionDesconectarTikTok, null);
  return (
    <form action={action} style={{ display: "contents" }}>
      <input type="hidden" name="id" value={espacioId} />
      <button className="btn-mini" type="submit" disabled={pending}>{pending ? "Desconectando…" : "Desconectar"}</button>
      {res?.ok && <span className="ok-mini" role="status">{res.ok}</span>}
      {res?.error && <span className="err" role="alert">{res.error}</span>}
    </form>
  );
}
