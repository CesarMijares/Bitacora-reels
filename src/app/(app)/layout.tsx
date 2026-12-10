import Link from "next/link";
import { cookies } from "next/headers";
import { signOut } from "@/auth";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { porAprobar } from "@/lib/estado";
import { Nav } from "@/components/Nav";
import { Marca } from "@/components/Marca";
import { Lateral } from "@/components/Lateral";
import { SelectorEspacio } from "@/components/SelectorEspacio";
import { espacioActivo, listaEspacios } from "@/lib/espacios";
import { siglas } from "@/lib/espacios-datos";
import { accionCambiarEspacio } from "./espacios/acciones";

const iniciales = (n?: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await socioActual();
  const [esp, lista, todas, jar] = await Promise.all([espacioActivo(), listaEspacios(), piezasConEventos(), cookies()]);
  const manualVisto = !!jar.get("manual_visto");
  const pend = porAprobar(todas);
  const pendDe = (id: number) => pend.filter((i) => i.p.espacioId === id).length;
  const opciones = lista.filter((e) => e.activo).map((e) => ({ id: e.id, nombre: e.nombre, nicho: e.nicho, siglas: siglas(e.nombre), pendientes: pendDe(e.id) }));
  const activo = opciones.find((o) => o.id === esp.id) ?? { id: esp.id, nombre: esp.nombre, nicho: esp.nicho, siglas: siglas(esp.nombre), pendientes: pendDe(esp.id) };
  const pendientes = activo.pendientes;
  return (
    <div className="app">
      <Lateral>
        <div className="side-top">
          <Marca />
          <SelectorEspacio activo={activo} opciones={opciones} cambiar={accionCambiarEspacio} />
        </div>
        <Nav porAprobar={pendientes} />
        <div className="side-pie">
          {!manualVisto && <Link className="manual-aviso" href="/manual"><b>¿Primera vez?</b> Mira el manual de la Bitácora</Link>}
          <div className="auto">
            <span className="mono-lbl">Crónicas del Tiempo · Bitácora</span>
            <span>Muse trabaja en guion, narración y video; James aprueba cada etapa. La publicación es por YouTube Studio.</span>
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
