import { signOut } from "@/auth";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { porAprobar } from "@/lib/estado";
import { Nav } from "@/components/Nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await socioActual();
  const pendientes = porAprobar(await piezasConEventos()).length;
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">Bitácora Reels 3D<small>Trazabilidad de producción</small></div>
        <div className="topbar-user">
          <span>{u.name} · socio · {u.area}</span>
          <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
            <button className="btn ghost" type="submit" style={{ padding: "6px 10px" }}>Salir</button>
          </form>
        </div>
      </header>
      <p className="team"><b>Tres socios con el mismo acceso.</b> Claude produce; cualquier socio aprueba ideas, guiones y videos, y publica.</p>
      <Nav porAprobar={pendientes} />
      {children}
    </div>
  );
}
