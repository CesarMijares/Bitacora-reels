"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Tablero"],
  ["/nueva", "Nueva pieza"],
  ["/registrar", "Registrar avance"],
  ["/pendientes", "Mis pendientes"],
  ["/avisos", "Avisos WhatsApp"],
  ["/metricas", "Métricas"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Secciones">
      {LINKS.map(([href, n]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{n}</Link>
      ))}
    </nav>
  );
}
