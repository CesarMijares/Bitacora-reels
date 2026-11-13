import Link from "next/link";
import type { Estado, Red, TipoPieza } from "@prisma/client";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, REDES, TIPO_N, esVideo } from "@/lib/etapas";
import { actual, atrasado, estadoEtapa, fdia, fmt, porAprobar, quien, redesDe, tzNombre, ultimo, type PiezaE } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { Pill, RedesChips, cls } from "@/components/ui";
import { ListaPaginada, TablaPaginada } from "@/components/Paginado";

export const dynamic = "force-dynamic";

/** Columnas del flujo: agrupan las etapas equivalentes de cada tipo de pieza. */
const COLUMNAS = [
  { n: "Idea", k: ["idea"] },
  { n: "Guion", k: ["guion", "texto", "atom"] },
  { n: "Voz · Diseño", k: ["voz", "diseno"] },
  { n: "Video final · Revisión", k: ["video", "revision", "arte"] },
  { n: "Publicación", k: ["publica"] },
];
const MAX_POR_COLUMNA = 5;

function saludo(tz: string) {
  const h = +new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date());
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}
function fechaLarga(tz: string) {
  return new Intl.DateTimeFormat("es-EC", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(new Date());
}
function hoyLocal(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
const dia = (p: PiezaE) => p.fechaPublicacion.toISOString().slice(0, 10);

function Chip({ s, texto }: { s: Estado; texto?: string }) {
  return <span className={`pill ${cls(s)}`}><span className="dot" />{texto ?? ESTADO_N[s]}</span>;
}

export default async function Tablero({ searchParams }: { searchParams: Promise<{ tipo?: string; red?: string; ver?: string }> }) {
  const u = await socioActual();
  const tz = u.zonaHoraria;
  const { tipo, red, ver } = await searchParams;
  const [todas, users] = await Promise.all([piezasConEventos((await espacioActivo()).id), db.user.findMany()]);

  const aprobar = porAprobar(todas);
  const abiertas = todas.filter((p) => actual(p) !== null);
  const atrasadas = todas.filter((p) => atrasado(p));
  const hoy = hoyLocal(tz);
  const proximas = abiertas.filter((p) => dia(p) >= hoy).sort((a, b) => +a.fechaPublicacion - +b.fechaPublicacion);
  const proxima = proximas[0];
  const enProduccion = abiertas.filter((p) => { const c = actual(p)!; return c.et.k !== "idea" && c.et.k !== "publica"; });
  const semana = new Date(hoy + "T00:00:00Z"); semana.setUTCDate(semana.getUTCDate() + 7);
  const sieteDias = proximas.filter((p) => p.fechaPublicacion < semana);

  const actividad = todas.flatMap((p) => p.eventos.map((e) => ({ p, e })))
    .sort((a, b) => +b.e.createdAt - +a.e.createdAt).slice(0, 70);

  const nombre = (u.name ?? "").split(" ")[0];
  const pendAprobar = aprobar.filter((i) => i.envio.usuarioId !== u.id).length;

  const filas = todas.filter((p) =>
    (!tipo || p.tipo === tipo) && (!red || redesDe(p).includes(red as Red)) &&
    (!ver || (ver === "late" ? atrasado(p) : actual(p) !== null)));
  const videos = todas.filter((p) => esVideo(p.tipo)).length;

  return (
    <section className="dash">
      <header className="dash-head">
        <div className="dash-titulo">
          <span className="mono-lbl">{fechaLarga(tz)}</span>
          <h1>{saludo(tz)}, {nombre}</h1>
          <p className="lead">
            {pendAprobar
              ? <>Tienes <b className="ambar">{pendAprobar} {pendAprobar === 1 ? "entrega" : "entregas"}</b> esperando tu decisión.</>
              : <>No tienes nada esperando tu decisión.</>}
            {" "}{atrasadas.length ? <b className="rojo">{atrasadas.length} {atrasadas.length === 1 ? "pieza atrasada" : "piezas atrasadas"}.</b> : "Nada atrasado."}
          </p>
        </div>
        <Link className="btn" href="/nueva">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nueva pieza
        </Link>
      </header>

      <div className="kpis">
        <Link href="/aprobar" className={`kpi${aprobar.length ? " kpi-ambar" : ""}`}>
          <span className="mono-lbl">Por aprobar</span>
          <b>{aprobar.length}</b>
          <span>{aprobar.length ? Object.entries(aprobar.reduce<Record<string, number>>((a, i) => ({ ...a, [i.et.n]: (a[i.et.n] ?? 0) + 1 }), {})).map(([n, c]) => `${c} ${n.toLowerCase()}`).join(" · ") : "Todo al día"}</span>
        </Link>
        <div className="kpi">
          <span className="mono-lbl">En producción</span>
          <b>{enProduccion.length}</b>
          <span>Guion, voz o video en marcha</span>
        </div>
        <div className="kpi">
          <span className="mono-lbl">Próxima publicación</span>
          <b>{proxima ? fdia(proxima.fechaPublicacion) : "—"}</b>
          <span className="trunc">{proxima ? <Link href={`/pieza/${proxima.id}`}>{proxima.titulo}</Link> : "Sin piezas programadas"}</span>
        </div>
        <div className={`kpi${atrasadas.length ? " kpi-rojo" : ""}`}>
          <span className="mono-lbl">Cola planificada</span>
          <b>{abiertas.length}</b>
          <span>{proximas.length ? `Hasta el ${fdia(proximas[proximas.length - 1].fechaPublicacion)}` : "Sin fechas"}{atrasadas.length ? ` · ${atrasadas.length} atrasadas` : ""}</span>
        </div>
      </div>

      <section className="panel flujo-panel" aria-labelledby="flujo">
        <div className="flujo-cab">
          <h2 id="flujo">Flujo de producción</h2>
          <div className="leyenda">
            {(["PENDIENTE", "EN_CURSO", "EN_REVISION", "LISTO", "RECHAZADO"] as const).map((s) => <Chip key={s} s={s} />)}
          </div>
        </div>
        <div className="flujo-scroll">
          <div className="flujo">
            {COLUMNAS.map((col) => {
              const piezas = abiertas.filter((p) => col.k.includes(actual(p)!.et.k));
              return (
                <div className="flujo-col" key={col.n}>
                  <div className="flujo-col-cab"><span>{col.n}</span><span className="mono">{piezas.length}</span></div>
                  {piezas.slice(0, MAX_POR_COLUMNA).map((p) => {
                    const c = actual(p)!; const late = atrasado(p);
                    return (
                      <Link key={p.id} href={`/pieza/${p.id}`} className={`pc ${cls(c.s)}`}>
                        <Chip s={c.s} texto={c.s === "EN_CURSO" && c.et.grupo === "BOT" ? "Claude trabajando" : undefined} />
                        <span className="pc-t">{p.titulo}</span>
                        <span className={`pc-m mono${late ? " late" : ""}`}>#{p.id} · {fdia(p.fechaPublicacion)}{late ? " · atrasada" : ""}</span>
                      </Link>
                    );
                  })}
                  {piezas.length > MAX_POR_COLUMNA && <a className="pc-mas" href="#todas">+{piezas.length - MAX_POR_COLUMNA} más</a>}
                  {!piezas.length && <div className="pc-vacia">Nada en esta etapa.</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="dos">
        <section className="panel" aria-labelledby="agenda">
          <h2 id="agenda">Próximos 7 días</h2>
          <ListaPaginada className="agenda" etiqueta="próximos 7 días" vacio={<p className="empty">No hay publicaciones en los próximos 7 días.</p>}>
            {sieteDias.map((p) => {
              const c = actual(p)!;
              return (
                <li key={p.id}>
                  <span className="mono">{dia(p) === hoy ? "HOY" : fdia(p.fechaPublicacion).toUpperCase()}</span>
                  <Link href={`/pieza/${p.id}`}>{p.titulo}</Link>
                  <Chip s={c.s} texto={c.et.n} />
                </li>
              );
            })}
          </ListaPaginada>
        </section>

        <section className="panel" aria-labelledby="act">
          <h2 id="act">Actividad</h2>
          <ListaPaginada como="ol" className="actividad" etiqueta="actividad" vacio={<p className="empty">Todavía no hay movimientos.</p>}>
            {actividad.map(({ p, e }) => {
              const et = ETAPAS[p.tipo].find((x) => x.k === e.etapa);
              const bot = e.origen === "API";
              return (
                <li key={e.id}>
                  <span className={`avatar${bot ? " avatar-ia" : ""}`}>{bot ? "IA" : (e.usuario.name ?? "?").slice(0, 2).toUpperCase()}</span>
                  <span>
                    <b>{e.usuario.name}</b> · {et?.n ?? e.etapa}: {ESTADO_N[e.estadoAnterior]} → <b>{ESTADO_N[e.estadoNuevo]}</b> en <Link href={`/pieza/${p.id}`}>{p.titulo}</Link>
                    {e.nota && e.estadoNuevo === "RECHAZADO" && <span className="act-nota">«{e.nota}»</span>}
                    <span className="mono act-cuando">{fmt(e.createdAt, tz)}</span>
                  </span>
                </li>
              );
            })}
          </ListaPaginada>
        </section>
      </div>

      <section id="todas" className="todas">
        <div className="flujo-cab">
          <h2>Todas las piezas</h2>
          <span className="hint">{todas.length} piezas ({videos} videos) · horas en {tzNombre(tz)}</span>
        </div>
        <form className="filters" method="get">
          <div className="field"><label htmlFor="tipo">Tipo</label>
            <select id="tipo" name="tipo" defaultValue={tipo ?? ""}><option value="">Todos</option>
              {(Object.keys(TIPO_N) as TipoPieza[]).map((k) => <option key={k} value={k}>{TIPO_N[k]}</option>)}</select></div>
          <div className="field"><label htmlFor="red">Red</label>
            <select id="red" name="red" defaultValue={red ?? ""}><option value="">Todas</option>
              {REDES.map((r) => <option key={r.k} value={r.k}>{r.n}</option>)}</select></div>
          <div className="field"><label htmlFor="ver">Mostrar</label>
            <select id="ver" name="ver" defaultValue={ver ?? ""}><option value="">Todas las piezas</option><option value="late">Solo atrasadas</option><option value="open">Sin publicar</option></select></div>
          <button className="btn ghost" type="submit">Filtrar</button>
        </form>
        <TablaPaginada
          key={`${tipo ?? ""}-${red ?? ""}-${ver ?? ""}`}
          etiqueta="todas las piezas"
          cabecera={<thead><tr><th>Publica</th><th>Pieza</th><th>Tipo</th><th>Redes</th><th>Etapas</th><th>Etapa actual</th><th>Responsable</th><th>Último cambio</th></tr></thead>}
          vacio={<tr><td colSpan={8} className="empty">Ninguna pieza cumple el filtro.</td></tr>}
        >
            {filas.map((p) => {
              const cur = actual(p), ul = ultimo(p), late = atrasado(p);
              return (
                <tr key={p.id}>
                  <td className={`mono ${late ? "late" : ""}`}>{fdia(p.fechaPublicacion)}{late ? " · atrasada" : ""}</td>
                  <td className="reel"><Link href={`/pieza/${p.id}`}>{p.titulo}</Link></td>
                  <td style={{ whiteSpace: "nowrap" }}>{TIPO_N[p.tipo]}</td>
                  <td><RedesChips p={p} /></td>
                  <td><span style={{ display: "inline-flex", gap: 4 }}>
                    {ETAPAS[p.tipo].map((et) => { const s = estadoEtapa(p, et.k).s;
                      return <span key={et.k} className={`cell ${cls(s)} ${s === "PENDIENTE" ? "Pendiente" : ""}`} title={`${et.n}: ${ESTADO_N[s]}`} />; })}
                  </span></td>
                  <td style={{ whiteSpace: "nowrap" }}>{cur ? <>{cur.et.n} <Pill s={cur.s} /></> : <Pill s="LISTO" texto="Publicada" />}</td>
                  <td>{quien(p, users)}</td>
                  <td className="mono">{ul ? `${fmt(ul.createdAt, tz)} · ${ul.usuario.name}` : "Sin movimientos"}</td>
                </tr>
              );
            })}
        </TablaPaginada>
        <p className="hint" style={{ marginTop: 8 }}>Redes: IG Instagram · TT TikTok · YT YouTube Shorts · FB Facebook · IN LinkedIn. En verde, las redes donde ya salió.</p>
      </section>
    </section>
  );
}
