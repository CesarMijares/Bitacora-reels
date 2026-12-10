"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const I = {
  tablero: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  aprobar: <><path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="9" /></>,
  calendario: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  automatizar: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M10 9.5v5l4.5-2.5z" /></>,
  nueva: <path d="M12 5v14M5 12h14" />,
  registrar: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  pendientes: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
  publicacion: <path d="M5 12h14M13 6l6 6-6 6" />,
  avisos: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  metricas: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  rendimiento: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  monetizacion: <><circle cx="12" cy="12" r="9" /><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6.5v11" /></>,
  virales: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  manual: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19a2 2 0 0 1 2-2h13v4H6a2 2 0 0 1-2-2zM9 7h6" /></>,
  espacios: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M17.5 14v7M14 17.5h7" /></>,
};

const LINKS = [
  ["/", "Tablero", I.tablero],
  ["/aprobar", "Por aprobar", I.aprobar],
  ["/calendario", "Calendario", I.calendario],
  ["/automatizar", "Automatizar YouTube", I.automatizar],
  ["/nueva", "Nueva pieza", I.nueva],
  ["/virales", "Virales", I.virales],
  ["/registrar", "Registrar avance", I.registrar],
  ["/pendientes", "Mis pendientes", I.pendientes],
  ["/publicacion", "Publicación", I.publicacion],
  ["/avisos", "Avisos", I.avisos],
  ["/metricas", "Métricas", I.metricas],
  ["/rendimiento", "Rendimiento", I.rendimiento],
  ["/monetizacion", "Monetización", I.monetizacion],
  ["/espacios", "Espacios", I.espacios],
  ["/manual", "Manual", I.manual],
] as const;

export function Nav({ porAprobar = 0 }: { porAprobar?: number }) {
  const path = usePathname();
  return (
    <nav className="side-nav" aria-label="Secciones">
      {LINKS.map(([href, n, icono]) => {
        const activo = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={activo ? "page" : undefined}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icono}</svg>
            <span>{n}</span>
            {href === "/aprobar" && porAprobar > 0 && <span className="badge" aria-label={`${porAprobar} pendientes`}>{porAprobar}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
