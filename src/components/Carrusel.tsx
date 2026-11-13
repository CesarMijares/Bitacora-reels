"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Carrusel horizontal de tarjetas.
 * - Flechas a cada lado: avanzan o retroceden una página (una tarjeta en modo compacto) y se desactivan en los extremos.
 * - Paginación debajo: un punto por página (4 tarjetas en escritorio, 2 en tableta, 1 en celular) y el contador «1 / 3».
 * - También se puede deslizar con el dedo o con la rueda (scroll-snap).
 */
export function Carrusel({ children, etiqueta, inicial, compacto }: { children: ReactNode; etiqueta: string; inicial?: number; compacto?: boolean }) {
  const items = Children.toArray(children);
  const pista = useRef<HTMLDivElement>(null);
  const [porVista, setPorVista] = useState(4);
  const [indice, setIndice] = useState(0); // primera tarjeta visible

  // Cuántas tarjetas caben según el ancho
  useEffect(() => {
    const calc = () => {
      const w = pista.current?.clientWidth ?? window.innerWidth;
      // Tarjetas compactas (cola de la bandeja): caben 4 desde ~820 px; a partir de la 5.ª aparecen flechas y paginación
      setPorVista(compacto ? (w < 420 ? 1 : w < 640 ? 2 : w < 820 ? 3 : 4) : w < 480 ? 1 : w < 780 ? 2 : 4);
    };
    calc();
    const ro = new ResizeObserver(calc);
    if (pista.current) ro.observe(pista.current);
    return () => ro.disconnect();
  }, [compacto]);

  // Sigue la tarjeta visible cuando el usuario desliza
  const alDesplazar = useCallback(() => {
    const el = pista.current;
    if (!el) return;
    const primera = el.firstElementChild as HTMLElement | null;
    if (!primera) return;
    const paso = primera.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    setIndice(Math.round(el.scrollLeft / paso));
  }, []);

  // Lleva a la vista la tarjeta indicada (p. ej. la seleccionada en la bandeja) si quedó fuera
  useEffect(() => {
    const el = pista.current;
    if (inicial == null || !el) return;
    const hijo = el.children[inicial] as HTMLElement | undefined;
    if (!hijo) return;
    const izq = hijo.offsetLeft - el.offsetLeft;
    if (izq < el.scrollLeft || izq + hijo.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollTo({ left: izq, behavior: "auto" });
  }, [inicial]);

  const irA = (i: number) => {
    const el = pista.current;
    if (!el) return;
    const max = Math.max(0, items.length - porVista);
    const destino = Math.min(Math.max(i, 0), max);
    const hijo = el.children[destino] as HTMLElement | undefined;
    if (hijo) el.scrollTo({ left: hijo.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  const paginas = Math.max(1, Math.ceil(items.length / porVista));
  const alInicio = indice <= 0;
  const alFinal = indice >= items.length - porVista;
  // La última página puede quedar incompleta: al llegar al tope se marca igual
  const paginaActual = alFinal ? paginas - 1 : Math.min(paginas - 1, Math.floor(indice / porVista));
  const salto = compacto ? 1 : porVista;
  const sobra = items.length > porVista;

  return (
    <div className="carrusel" role="region" aria-roledescription="carrusel" aria-label={etiqueta}>
      <div className="carrusel-marco">
        {sobra && (
          <button type="button" className="carrusel-flecha izq" onClick={() => irA(indice - salto)} disabled={alInicio} aria-label="Anterior">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </button>
        )}
        <div
          ref={pista}
          className="carrusel-pista"
          onScroll={alDesplazar}
          style={{ ["--por-vista" as string]: porVista }}
        >
          {items.map((it, i) => (
            <div className="carrusel-item" key={i} role="group" aria-label={`${i + 1} de ${items.length}`}>{it}</div>
          ))}
        </div>
        {sobra && (
          <button type="button" className="carrusel-flecha der" onClick={() => irA(indice + salto)} disabled={alFinal} aria-label="Siguiente">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        )}
      </div>

      {sobra && (
        <div className="carrusel-pie">
          <nav className="carrusel-paginas" aria-label="Páginas">
            {Array.from({ length: paginas }, (_, p) => (
              <button
                key={p}
                type="button"
                className={p === paginaActual ? "activa" : ""}
                aria-current={p === paginaActual ? "true" : undefined}
                aria-label={`Página ${p + 1}`}
                onClick={() => irA(p * porVista)}
              />
            ))}
          </nav>
          <span className="carrusel-contador">
            {compacto
              ? <>{Math.min(indice + 1, items.length)}–{Math.min(indice + porVista, items.length)} de {items.length}</>
              : <>{paginaActual + 1} / {paginas}</>}
          </span>
        </div>
      )}
    </div>
  );
}
