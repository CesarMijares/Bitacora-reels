"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Op = { id: number; nombre: string; nicho: string; siglas: string; pendientes: number };

/** Selector del espacio de trabajo en la barra lateral. */
export function SelectorEspacio({ activo, opciones, cambiar }: { activo: Op; opciones: Op[]; cambiar: (f: FormData) => Promise<void> }) {
  const path = usePathname();
  // Una ficha es de un espacio concreto: al cambiar de espacio se vuelve al tablero.
  const volver = path.startsWith("/pieza/") || /^\/espacios\/\d+/.test(path) ? "/" : path;
  return (
    <details className="espacio-sel" key={activo.id}>
      <summary className="espacio" title={`Espacio de trabajo: ${activo.nombre}`}>
        <span className="espacio-ico">{activo.siglas}</span>
        <span className="espacio-txt"><b>{activo.nombre}</b><small>Espacio de trabajo</small></span>
        <svg className="espacio-flecha" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="espacio-menu">
        {opciones.map((o) => (
          <form key={o.id} action={cambiar}>
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="volver" value={volver} />
            <button type="submit" className="espacio-op" aria-current={o.id === activo.id ? "true" : undefined}>
              <span className="espacio-ico">{o.siglas}</span>
              <span className="espacio-txt"><b>{o.nombre}</b><small>{o.pendientes ? `${o.pendientes} por aprobar` : o.nicho}</small></span>
              {o.id === activo.id && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}
            </button>
          </form>
        ))}
        <div className="espacio-menu-pie">
          <Link href="/espacios">Todos los espacios</Link>
          <Link href="/espacios/nuevo">+ Nuevo espacio</Link>
        </div>
      </div>
    </details>
  );
}
