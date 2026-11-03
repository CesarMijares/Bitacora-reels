import { signOut } from "@/auth";
import { socioActual } from "@/lib/sesion";
import { Nav } from "@/components/Nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await socioActual();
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
      <p className="team"><b>Tres socios con el mismo acceso.</b> Cualquier socio aprueba guiones y publica.</p>
      <Nav />
      {children}
    </div>
  );
}
