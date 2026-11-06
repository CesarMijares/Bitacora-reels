"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Tablero"],
  ["/nueva", "Nueva pieza"],
  ["/aprobar", "Por aprobar"],
  ["/registrar", "Registrar avance"],
  ["/pendientes", "Mis pendientes"],
  ["/publicacion", "Publicación"],
  ["/avisos", "Avisos WhatsApp"],
  ["/metricas", "Métricas"],
] as const;

export function Nav({ porAprobar = 0 }: { porAprobar?: number }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Secciones">
      {LINKS.map(([href, n]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          {n}{href === "/aprobar" && porAprobar > 0 && <span className="badge" aria-label={`${porAprobar} pendientes`}>{porAprobar}</span>}
        </Link>
      ))}
    </nav>
  );
}
