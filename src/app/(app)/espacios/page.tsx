import Link from "next/link";
import { db } from "@/lib/db";
import { actual, porAprobar } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo, listaEspacios, pageIdDe } from "@/lib/espacios";
import { CAPACIDAD_MOTOR, claveTiktok, claveYoutube, siglas } from "@/lib/espacios-datos";
import { listarPaginas } from "@/lib/publicar/meta";
import { RedIcono } from "@/components/RedIcono";
import { accionCambiarEspacio } from "./acciones";

export const dynamic = "force-dynamic";

export default async function Espacios() {
  await socioActual();
  const [esp, lista, todas, creds, paginas] = await Promise.all([
    espacioActivo(), listaEspacios(), piezasConEventos(),
    db.credencial.findMany({ where: { OR: [{ clave: { startsWith: "youtube:" } }, { clave: { startsWith: "tiktok:" } }] }, select: { clave: true, detalle: true } }),
    listarPaginas().catch((e) => e as Error),
  ]);
  const pend = porAprobar(todas);
  const activos = lista.filter((e) => e.activo);
  const usados = activos.reduce((s, e) => s + e.reelsPorDia, 0);
  const datos = lista.map((e) => {
    const ps = todas.filter((p) => p.espacioId === e.id);
    const pageId = pageIdDe(e);
    const pag = paginas instanceof Error ? null : paginas.find((x) => x.id === pageId) ?? null;
    return {
      e, pageId, pag,
      yt: creds.find((c) => c.clave === claveYoutube(e.id)) ?? null,
      tt: creds.find((c) => c.clave === claveTiktok(e.id)) ?? null,
      cola: ps.filter((p) => actual(p)).length, publicadas: ps.filter((p) => !actual(p)).length,
      porAprobar: pend.filter((i) => i.p.espacioId === e.id).length,
    };
  });

  return (
    <section className="esp">
      <header className="esp-cab">
        <div>
          <h1>Espacios</h1>
          <p className="lead">Un espacio por nicho, cada uno con sus cuentas, su estilo y su calendario. El selector de la barra lateral cambia el espacio con el que trabajas.</p>
        </div>
        <Link className="btn" href="/espacios/nuevo">Nuevo espacio</Link>
      </header>

      <div className="kpis" style={{ marginBottom: 20 }}>
        <div className="kpi"><span className="mono-lbl">Espacios activos</span><b>{activos.length}</b><span>{lista.length - activos.length ? `${lista.length - activos.length} archivados` : "ninguno archivado"}</span></div>
        <div className="kpi"><span className="mono-lbl">En producción</span><b>{datos.reduce((s, d) => s + d.cola, 0)}</b><span>piezas sin publicar en todas sus redes</span></div>
        <div className="kpi"><span className="mono-lbl">Publicadas</span><b>{datos.reduce((s, d) => s + d.publicadas, 0)}</b><span>en todos los espacios</span></div>
        <div className={`kpi ${usados > CAPACIDAD_MOTOR ? "kpi-rojo" : "kpi-ambar"}`}><span className="mono-lbl">Renders por noche</span><b>{usados} / {CAPACIDAD_MOTOR}</b><span>capacidad supuesta del motor</span></div>
      </div>

      {paginas instanceof Error && <p className="err" role="alert">No pude leer las páginas de Meta: {paginas.message}</p>}

      <div className="esp-grid">
        {datos.map(({ e, pageId, pag, yt, tt, cola, publicadas, porAprobar: n }) => (
          <article key={e.id} className={`panel esp-card${e.id === esp.id ? " activo" : ""}${e.activo ? "" : " archivado"}`}>
            <div className="esp-card-cab">
              <span className="espacio-ico">{siglas(e.nombre)}</span>
              <div className="esp-card-tit"><h2>{e.nombre}</h2><small>{e.nicho}</small></div>
              {e.id === esp.id && <span className="tag tag-uso">En uso</span>}
              {!e.activo && <span className="tag">Archivado</span>}
            </div>
            <ul className="esp-redes">
              <li><RedIcono red="INSTAGRAM" size={15} /><span>{pag?.ig ? `@${pag.ig}` : pageId ? "Sin Instagram vinculado" : "Sin cuenta"}</span></li>
              <li><RedIcono red="FACEBOOK" size={15} /><span>{pag ? pag.nombre : pageId ? `Página ${pageId}` : "Sin página"}</span></li>
              <li><RedIcono red="YOUTUBE" size={15} /><span>{yt ? yt.detalle ?? "Canal conectado" : "Sin canal"}</span></li>
              <li><RedIcono red="TIKTOK" size={15} /><span>{tt ? tt.detalle ?? "Cuenta conectada" : "A mano (sin cuenta)"}</span></li>
            </ul>
            <dl className="esp-num">
              <div><dt>En producción</dt><dd>{cola}</dd></div>
              <div><dt>Por aprobar</dt><dd>{n}</dd></div>
              <div><dt>Publicadas</dt><dd>{publicadas}</dd></div>
              <div><dt>Reels / día</dt><dd>{e.reelsPorDia}</dd></div>
            </dl>
            <div className="esp-acc">
              {e.activo && e.id !== esp.id && (
                <form action={accionCambiarEspacio}>
                  <input type="hidden" name="id" value={e.id} /><input type="hidden" name="volver" value="/" />
                  <button className="btn" type="submit">Trabajar aquí</button>
                </form>
              )}
              <Link className="btn ghost" href={`/espacios/${e.id}`}>Configurar</Link>
            </div>
          </article>
        ))}
        <Link href="/espacios/nuevo" className="esp-card esp-nuevo">
          <span aria-hidden="true">+</span>
          <b>Nuevo espacio</b>
          <small>Otro nicho con sus propias cuentas, voz y calendario.</small>
        </Link>
      </div>

      <div className="panel esp-regla">
        <span className="mono-lbl">Regla de oro multinicho</span>
        <p>Abre un espacio nuevo solo cuando el anterior publique a diario sin fallar durante un mes. Cada canal se juzga por separado: mejor dos canales constantes que cinco a medias.</p>
      </div>
    </section>
  );
}
