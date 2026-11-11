"use client";

import { useEffect, useState, type ReactNode } from "react";

const CLAVE = "bitacora:lateral";

/** Barra lateral que se colapsa a solo íconos. Recuerda la preferencia en este navegador. */
export function Lateral({ children }: { children: ReactNode }) {
  const [colapsada, setColapsada] = useState(false);

  useEffect(() => {
    try { setColapsada(localStorage.getItem(CLAVE) === "1"); } catch { /* sin almacenamiento */ }
  }, []);

  const alternar = () => {
    setColapsada((c) => {
      try { localStorage.setItem(CLAVE, c ? "0" : "1"); } catch { /* sin almacenamiento */ }
      return !c;
    });
  };

  return (
    <aside className={`side${colapsada ? " side-col" : ""}`} data-colapsada={colapsada ? "1" : "0"}>
      <button
        type="button"
        className="side-toggle"
        onClick={alternar}
        aria-label={colapsada ? "Expandir menú" : "Colapsar menú"}
        aria-expanded={!colapsada}
        title={colapsada ? "Expandir menú" : "Colapsar menú"}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M9 4v16" />
          {colapsada ? <path d="m13 10 2 2-2 2" /> : <path d="m16 10-2 2 2 2" />}
        </svg>
      </button>
      {children}
    </aside>
  );
}
