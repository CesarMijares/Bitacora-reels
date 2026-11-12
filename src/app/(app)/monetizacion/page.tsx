import Link from "next/link";
import { socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { CHECKLIST, checklistDe } from "@/lib/espacios-datos";
import { ytConectado, ytEstadisticas } from "@/lib/publicar/youtube";
import { RedIcono } from "@/components/RedIcono";
import { accionChecklist } from "../espacios/acciones";

export const dynamic = "force-dynamic";

const n = (x: number) => x.toLocaleString("es-EC");
const LARGO: Record<string, string> = {
  semanal: "Este espacio arma un video largo cada semana: es la vía más realista para sumar horas de visualización.",
  quincenal: "Este espacio arma un video largo cada dos semanas. Con uno semanal llegarías antes a las horas que pide YouTube.",
  no: "Este espacio no arma videos largos. Sin ellos solo queda la vía de vistas de Shorts, que es la más difícil.",
};

function Barra({ et, valor, meta, txt }: { et: string; valor: number | null; meta: number; txt: string }) {
  const pct = valor == null ? 0 : Math.min(100, (valor / meta) * 100);
  return (
    <div className="mon-barra">
      <div className="mon-barra-cab"><span>{et}</span><span className="mono">{txt}</span></div>
      <div className="track" role="img" aria-label={`${et}: ${txt}`}><div className="fill" style={{ width: `${Math.max(pct, valor ? 1 : 0)}%` }} /></div>
    </div>
  );
}

export default async function Monetizacion({ searchParams }: { searchParams: Promise<{ reglas?: string }> }) {
  await socioActual();
  const feb = (await searchParams).reglas === "2027";
  const esp = await espacioActivo();
  const conectado = await ytConectado(esp.id);
  const st = conectado ? await ytEstadisticas(esp.id).catch((e) => e as Error) : null;
  const subs = st && !(st instanceof Error) ? st.subs : null;
  const chk = checklistDe(esp);
  const hechos = CHECKLIST.filter((c) => chk[c.k]).length;

  return (
    <section className="mon">
      <header className="esp-cab">
        <div>
          <h1>Monetización · {esp.nombre}</h1>
          <p className="lead">Qué pide cada red para pagarte, cuánto le falta a este espacio y qué ingresos puedes tener mientras tanto. Reglas revisadas en noviembre de 2026.</p>
        </div>
        <nav className="mon-seg" aria-label="Reglas de YouTube">
          <Link href="/monetizacion" aria-current={!feb ? "page" : undefined}>Reglas de hoy</Link>
          <Link href="/monetizacion?reglas=2027" aria-current={feb ? "page" : undefined}>Desde 1 feb 2027</Link>
        </nav>
      </header>

      <div className="mon-redes">
        <div className="panel mon-yt">
          <div className="mon-red-cab"><RedIcono red="YOUTUBE" size={18} /><span className="mono-lbl">Programa de socios de YouTube</span></div>
          <h2>{feb ? "Desde febrero de 2027: más exigente" : "Hoy: 1.000 suscriptores y una de dos vías"}</h2>
          {!conectado && <p className="hint">Conecta el canal del espacio para ver su avance (<Link className="ev-link" href={`/espacios/${esp.id}#cuentas`}>Configurar</Link>).</p>}
          {st instanceof Error && <p className="err">{st.message}</p>}
          <Barra et="Suscriptores" valor={subs} meta={1000} txt={subs == null ? "— / 1.000" : `${n(subs)} / 1.000`} />
          <Barra et="Horas de videos largos (365 días)" valor={null} meta={feb ? 8000 : 4000} txt={`— / ${feb ? "8.000" : "4.000"} h`} />
          <Barra et="Vistas de Shorts (90 días)" valor={null} meta={feb ? 20e6 : 10e6} txt={`— / ${feb ? "20" : "10"} M`} />
          <p className="hint">Horas y vistas de Shorts necesitan el permiso de YouTube Analytics, que todavía no pedimos.{st && !(st instanceof Error) ? ` Vistas totales del canal: ${n(st.vistas)} en ${n(st.videos)} videos.` : ""}</p>
          <p className="hint">{feb
            ? "Para cobrar por Shorts después de entrar hay que sostener 10 M de vistas cada 90 días. Las horas de video largo son la vía más realista."
            : "Basta cumplir una vía (horas o Shorts), además de los suscriptores. Entrar antes del 1 de febrero mantiene las reglas actuales."}</p>
        </div>
        <div className="panel">
          <div className="mon-red-cab"><RedIcono red="FACEBOOK" size={18} /><span className="mono-lbl">Monetización de contenido</span></div>
          <h2>Solo por invitación</h2>
          <p>Meta invita a las páginas con publicaciones constantes y buen alcance. No hay un umbral público; la vía rápida pide 100.000 seguidores en otra red.</p>
        </div>
        <div className="panel">
          <div className="mon-red-cab"><RedIcono red="INSTAGRAM" size={18} /><RedIcono red="TIKTOK" size={18} /><span className="mono-lbl">Instagram y TikTok</span></div>
          <h2>Sin pago directo hoy</h2>
          <p><b>Instagram</b> no paga por reproducciones en Ecuador: sirve para crecer y cerrar marcas.</p>
          <p><b>TikTok</b>: el Programa de recompensas no admite Ecuador. Úsalo como vitrina y para llevar gente a YouTube.</p>
        </div>
      </div>

      <div className="mon-abajo">
        <div className="panel">
          <div className="panel-tit"><h2>Revisión de contenido auténtico</h2><span className={`mono ${hechos === CHECKLIST.length ? "mon-ok" : "mon-falta"}`}>{hechos} / {CHECKLIST.length}</span></div>
          <p className="hint">YouTube revisa el canal entero: si parece producción en serie sin aporte humano, no entra al programa. Marca lo que este espacio ya cumple.</p>
          <ul className="mon-check">
            {CHECKLIST.map((c) => (
              <li key={c.k}>
                <form action={accionChecklist}>
                  <input type="hidden" name="id" value={esp.id} /><input type="hidden" name="k" value={c.k} />
                  <button type="submit" aria-pressed={!!chk[c.k]}>
                    <span className="mon-caja" aria-hidden="true">{chk[c.k] ? "✓" : ""}</span>
                    <span><b>{c.t}</b><small>{c.d}</small></span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
        <div className="mon-lado">
          <div className="panel">
            <span className="mono-lbl">Ingresos mientras creces</span>
            <ol className="mon-ingresos">
              <li><b>Reels para negocios.</b> Tu motor ya produce: véndelo por paquetes a negocios locales. Es el ingreso más rápido.</li>
              <li><b>Afiliados.</b> Enlaces a libros, equipos o cursos del nicho en la descripción y el comentario fijado.</li>
              <li><b>Marcas.</b> Con 5.000–10.000 seguidores reales de un nicho claro ya puedes ofrecer un reel patrocinado.</li>
            </ol>
          </div>
          <div className="panel">
            <span className="mono-lbl">Video largo</span>
            <p>{LARGO[esp.videoLargo] ?? LARGO.no}</p>
            <Link className="ev-link" href={`/espacios/${esp.id}`}>Cambiar en la configuración del espacio</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
