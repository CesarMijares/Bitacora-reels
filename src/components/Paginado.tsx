"use client";

import { Children, useState, type ReactNode } from "react";

function Paginador({ pagina, total, porPagina, items, onCambiar, etiqueta }: {
  pagina: number; total: number; porPagina: number; items: number; onCambiar: (p: number) => void; etiqueta: string;
}) {
  if (total <= 1) return null;
  // Números visibles: primera, última y las vecinas de la actual
  const nums = Array.from({ length: total }, (_, i) => i).filter((i) => i === 0 || i === total - 1 || Math.abs(i - pagina) <= 1);
  const desde = pagina * porPagina + 1, hasta = Math.min(items, (pagina + 1) * porPagina);
  return (
    <nav className="pag" aria-label={`Páginas de ${etiqueta}`}>
      <span className="pag-info mono">{desde}–{hasta} de {items}</span>
      <div className="pag-btns">
        <button type="button" onClick={() => onCambiar(pagina - 1)} disabled={pagina === 0} aria-label="Página anterior">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        {nums.map((i, k) => (
          <span key={i} style={{ display: "contents" }}>
            {k > 0 && i - nums[k - 1] > 1 && <span className="pag-sep" aria-hidden="true">…</span>}
            <button type="button" onClick={() => onCambiar(i)} aria-current={i === pagina ? "page" : undefined} className={i === pagina ? "activa" : ""}>{i + 1}</button>
          </span>
        ))}
        <button type="button" onClick={() => onCambiar(pagina + 1)} disabled={pagina === total - 1} aria-label="Página siguiente">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      </div>
    </nav>
  );
}

/** Lista paginada: muestra `porPagina` elementos y la paginación debajo. `como` decide la etiqueta de la lista. */
export function ListaPaginada({ children, porPagina = 7, como = "ul", className, etiqueta, vacio }: {
  children: ReactNode; porPagina?: number; como?: "ul" | "ol"; className?: string; etiqueta: string; vacio?: ReactNode;
}) {
  const items = Children.toArray(children);
  const [pagina, setPagina] = useState(0);
  const total = Math.max(1, Math.ceil(items.length / porPagina));
  const p = Math.min(pagina, total - 1);
  const Tag = como;
  if (!items.length) return <>{vacio}</>;
  return (
    <>
      <Tag className={className}>{items.slice(p * porPagina, (p + 1) * porPagina)}</Tag>
      <Paginador pagina={p} total={total} porPagina={porPagina} items={items.length} onCambiar={setPagina} etiqueta={etiqueta} />
    </>
  );
}

/** Tabla paginada: la cabecera queda fija y las filas se reparten en páginas. */
export function TablaPaginada({ cabecera, children, porPagina = 7, etiqueta, vacio }: {
  cabecera: ReactNode; children: ReactNode; porPagina?: number; etiqueta: string; vacio: ReactNode;
}) {
  const filas = Children.toArray(children);
  const [pagina, setPagina] = useState(0);
  const total = Math.max(1, Math.ceil(filas.length / porPagina));
  const p = Math.min(pagina, total - 1);
  return (
    <>
      <div className="tbl-wrap"><table>
        {cabecera}
        <tbody>{filas.length ? filas.slice(p * porPagina, (p + 1) * porPagina) : vacio}</tbody>
      </table></div>
      <Paginador pagina={p} total={total} porPagina={porPagina} items={filas.length} onCambiar={setPagina} etiqueta={etiqueta} />
    </>
  );
}
