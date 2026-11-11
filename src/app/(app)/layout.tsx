import { signOut } from "@/auth";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { porAprobar } from "@/lib/estado";
import { Nav } from "@/components/Nav";
import { Marca } from "@/components/Marca";
import { Lateral } from "@/components/Lateral";

const iniciales = (n?: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await socioActual();
  const pendientes = porAprobar(await piezasConEventos()).length;
  return (
    <div className="app">
      <Lateral>
        <div className="side-top">
          <Marca />
          <div className="espacio" title="Espacio de trabajo: Reels 3D">
            <span className="espacio-ico">R3</span>
            <span className="espacio-txt"><b>Reels 3D</b><small>Espacio de trabajo</small></span>
          </div>
        </div>
        <Nav porAprobar={pendientes} />
        <div className="side-pie">
          <div className="auto">
            <span className="mono-lbl">Producción automática</span>
            <span>Claude trabaja a la <b>1:23</b> y publica a las <b>19:00</b>.</span>
          </div>
          <div className="usuario">
            {u.image
              // eslint-disable-next-line @next/next/no-img-element
              ? <img className="avatar avatar-foto" src={u.image} alt="" width={36} height={36} referrerPolicy="no-referrer" />
              : <span className="avatar">{iniciales(u.name)}</span>}
            <span className="usuario-txt">
              <b>{u.name}</b>
              <small title={u.email ?? ""}>{u.email}</small>
            </span>
            <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
              <button className="icon-btn" type="submit" aria-label="Cerrar sesión" title="Cerrar sesión">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
              </button>
            </form>
          </div>
        </div>
      </Lateral>
      <main className="main">{children}</main>
    </div>
  );
}
