import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { espacioActivo, listaEspacios, pageIdDe } from "@/lib/espacios";
import { formatosDe, pausadasDe } from "@/lib/espacios-datos";
import { REDES } from "@/lib/etapas";
import { FormPausarRed } from "@/components/FormPausarRed";
import { horariosDe, zonaDe } from "@/lib/horarios";
import { listarPaginas } from "@/lib/publicar/meta";
import { ytConectado } from "@/lib/publicar/youtube";
import { ttAuditada, ttConectado } from "@/lib/publicar/tiktok";
import { AVISO_SIN_AUDITORIA } from "@/lib/publicar/tiktok-logica";
import { FormDesconectarTikTok } from "@/components/FormDesconectarTikTok";
import { FormEspacio } from "@/components/FormEspacio";
import { FormPaginaFb } from "@/components/FormPaginaFb";
import { RedIcono } from "@/components/RedIcono";
import { accionCambiarEspacio } from "../acciones";

export const dynamic = "force-dynamic";

export default async function ConfigEspacio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ yt?: string; tt?: string; nuevo?: string }> }) {
  const u = await socioActual();
  const [{ id }, { yt: avisoYt, tt: avisoTt, nuevo }] = await Promise.all([params, searchParams]);
  const e = await db.espacio.findUnique({ where: { id: Number(id) } });
  if (!e) notFound();
  const [esp, lista, yt, tt, paginas, socios] = await Promise.all([
    espacioActivo(), listaEspacios(), ytConectado(e.id), ttConectado(e.id), listarPaginas().catch((x) => x as Error),
    db.user.findMany({ where: { rol: "SOCIO", activo: true }, orderBy: { name: "asc" } }),
  ]);
  const pageId = pageIdDe(e);
  const otros = lista.filter((x) => x.activo && x.id !== e.id).reduce((s, x) => s + x.reelsPorDia, 0);
  const pag = paginas instanceof Error ? null : paginas.find((p) => p.id === pageId) ?? null;
  const opciones = paginas instanceof Error ? [] : paginas.map((p) => ({ ...p, en: lista.find((x) => x.id !== e.id && pageIdDe(x) === p.id)?.nombre ?? null }));

  return (
    <section className="esp">
      <nav className="esp-ruta" aria-label="Ruta"><Link href="/espacios">Espacios</Link><span aria-hidden="true">/</span><span>{e.nombre}</span></nav>
      <header className="esp-cab">
        <div>
          <h1>{e.nombre}</h1>
          <p className="lead">{e.nicho}</p>
        </div>
        {e.activo && e.id !== esp.id ? (
          <form action={accionCambiarEspacio}>
            <input type="hidden" name="id" value={e.id} /><input type="hidden" name="volver" value="/" />
            <button className="btn" type="submit">Trabajar en este espacio</button>
          </form>
        ) : e.id === esp.id ? <span className="tag tag-uso">Espacio en uso</span> : <span className="tag">Archivado</span>}
      </header>
      {nuevo && <p className="ok" role="status">Espacio creado y elegido como espacio de trabajo. Ahora conecta sus cuentas.</p>}
      {avisoYt && <p className="ok" role="status">{avisoYt}</p>}
      {avisoTt && <p className="ok" role="status">{avisoTt}</p>}

      <div className="esp-config">
        <FormEspacio otros={otros} v={{
          id: e.id, nombre: e.nombre, nicho: e.nicho, publico: e.publico, promesa: e.promesa, idioma: e.idioma, tono: e.tono, estilo: e.estilo,
          voz: e.voz, musica: e.musica, formatos: formatosDe(e), fuentes: e.fuentes, hashtags: e.hashtags, reelsPorDia: e.reelsPorDia, videoLargo: e.videoLargo, activo: e.activo,
          horarios: horariosDe(e), zonaHoraria: zonaDe(e),
        }} />

        <aside className="esp-lado">
          <div className="panel" id="cuentas">
            <h2>Cuentas del espacio</h2>
            <div className="esp-cuenta">
              <div className="esp-cuenta-cab"><RedIcono red="FACEBOOK" size={18} /><b>Facebook</b><RedIcono red="INSTAGRAM" size={18} /><b>Instagram</b></div>
              {paginas instanceof Error
                ? <p className="err">No pude leer las páginas de Meta: {paginas.message}</p>
                : <FormPaginaFb espacioId={e.id} actual={pageId} paginas={opciones} />}
              <p className="hint">{pag ? (pag.ig ? `Instagram: @${pag.ig}` : "Esta página no tiene una cuenta de Instagram vinculada.") : "Para agregar una página: créala, súmala al portafolio de Meta y asígnala a bitacora-bot con control total. Después aparece aquí."}</p>
            </div>
            <div className="esp-cuenta">
              <div className="esp-cuenta-cab"><RedIcono red="YOUTUBE" size={18} /><b>YouTube Shorts</b><span className={`tag ${yt ? "tag-uso" : ""}`}>{yt ? "Conectado" : "Sin canal"}</span></div>
              <p className="hint">{yt ? `${yt.detalle} · desde ${fmt(yt.actualizado, u.zonaHoraria)}` : "Al conectar, Google te pide elegir la cuenta o el canal de marca de este nicho."}</p>
              <a className="btn ghost" href={`/api/youtube/conectar?espacio=${e.id}`}>{yt ? "Volver a conectar" : "Conectar canal"}</a>
              <p className="conex-legal">
                Usa los YouTube API Services. Al conectar aceptas los{" "}
                <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Términos de YouTube</a> y la{" "}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacidad de Google</a>.{" "}
                <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">Revocar acceso</a>
              </p>
            </div>
            <div className="esp-cuenta">
              <div className="esp-cuenta-cab"><RedIcono red="TIKTOK" size={18} /><b>TikTok</b><span className={`tag ${tt ? "tag-uso" : ""}`}>{tt ? "Conectado" : "Sin cuenta"}</span></div>
              <p className="hint">{tt
                ? `${tt.detalle} · desde ${fmt(tt.actualizado, u.zonaHoraria)}${ttAuditada() ? "" : ` · ${AVISO_SIN_AUDITORIA}`}`
                : "Sin cuenta conectada, TikTok se sube a mano: llega un WhatsApp y el video y el texto quedan en la ficha."}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <a className="btn ghost" href={`/api/tiktok/conectar?espacio=${e.id}`}>{tt ? "Volver a conectar" : "Conectar TikTok"}</a>
                {tt && <FormDesconectarTikTok espacioId={e.id} />}
              </div>
              <p className="conex-legal">
                Usa Login Kit y Content Posting API de TikTok: perfil básico y publicación de videos. Al conectar aceptas los{" "}
                <a href="https://www.tiktok.com/legal/page/row/terms-of-service/es" target="_blank" rel="noopener noreferrer">Términos de TikTok</a>.{" "}
                <a href="/privacidad">Nuestra privacidad</a>
              </p>
            </div>
          </div>

          <div className="panel" id="pausa">
            <h2>Redes en pausa</h2>
            <FormPausarRed espacioId={e.id}
              pausadas={Object.entries(pausadasDe(e)).map(([red, x]) => ({ red: red as (typeof REDES)[number]["k"], nombre: REDES.find((r) => r.k === red)?.n ?? red, motivo: x.motivo, desde: fmt(new Date(x.desde), u.zonaHoraria), por: x.por }))}
              disponibles={REDES.filter((r) => !pausadasDe(e)[r.k]).map((r) => ({ red: r.k, nombre: r.n }))} />
          </div>

          <div className="panel">
            <h2>Equipo</h2>
            <ul className="esp-equipo">
              {socios.map((s) => <li key={s.id}><span className="avatar">{(s.name ?? "?").slice(0, 1)}</span><span>{s.name}</span><small>Aprueba</small></li>)}
              <li><span className="avatar avatar-claude">M</span><span>Muse</span><small>Idea → guion → narración → video final</small></li>
            </ul>
            <p className="hint">Los socios ven y aprueban las piezas de todos los espacios.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
