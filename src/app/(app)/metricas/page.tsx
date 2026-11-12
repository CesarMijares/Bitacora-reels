import { db } from "@/lib/db";
import { ETAPAS, REDES, TIPO_N } from "@/lib/etapas";
import { actual, atrasado, publicadas, redesDe } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import type { TipoPieza } from "@prisma/client";
import { RedNombre } from "@/components/RedIcono";

export const dynamic = "force-dynamic";

function Barras({ filas, sufijo = "", tono = "accent" }: { filas: [string, number, string?, React.ReactNode?][]; sufijo?: string; tono?: "accent" | "listo" | "ambar" }) {
  const m = Math.max(1, ...filas.map((f) => f[1]));
  return <div className={`bars bars-${tono}`}>{filas.map(([k, v, txt, lab]) => (
    <div className="bar" key={k}><span className="bar-k">{lab ?? k}</span><div className="track"><div className="fill" style={{ width: `${(v / m) * 100}%` }} /></div><span className="mono">{txt ?? `${v}${sufijo}`}</span></div>))}</div>;
}

export default async function Metricas() {
  await socioActual();
  const [ps, users, nEv] = await Promise.all([piezasConEventos((await espacioActivo()).id), db.user.findMany(), db.evento.count()]);
  const durs: Record<string, number[]> = {};
  for (const p of ps) for (const et of ETAPAS[p.tipo]) {
    const evs = p.eventos.filter((e) => e.etapa === et.k);
    const a = evs.find((e) => e.estadoNuevo === "EN_CURSO"), b = evs.filter((e) => e.estadoNuevo === "LISTO").pop();
    if (a && b && b.createdAt > a.createdAt) (durs[et.n] ??= []).push((+b.createdAt - +a.createdAt) / 36e5);
  }
  const horas = Object.entries(durs).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length] as [string, number]);
  const porPersona = users.map((u) => [u.name ?? "", ps.reduce((s, p) => s + p.eventos.filter((e) => e.usuarioId === u.id).length, 0)] as [string, number]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const redes = REDES.map((r) => { const plan = ps.filter((p) => redesDe(p).includes(r.k)).length, hecho = ps.filter((p) => publicadas(p)[r.k]).length;
    return [r.n, hecho, `${hecho}/${plan}`, <RedNombre key={r.k} red={r.k} size={14} />] as [string, number, string, React.ReactNode]; });
  const tipos = (Object.keys(TIPO_N) as TipoPieza[]).map((t) => [TIPO_N[t], ps.filter((p) => p.tipo === t).length] as [string, number]);
  const nPub = ps.filter((p) => !actual(p)).length, nLate = ps.filter((p) => atrasado(p)).length;
  const rechazos = ps.reduce((s, p) => s + p.eventos.filter((e) => e.estadoNuevo === "RECHAZADO").length, 0);
  const aprobaciones = ps.reduce((s, p) => s + p.eventos.filter((e) => e.estadoNuevo === "LISTO" && ETAPAS[p.tipo].find((x) => x.k === e.etapa)?.aprueba).length, 0);
  const tasa = aprobaciones + rechazos ? Math.round((aprobaciones / (aprobaciones + rechazos)) * 100) : null;

  const kpis: { n: string; l: string; sub: string; c?: string }[] = [
    { n: String(ps.length), l: "Piezas en el calendario", sub: `${nPub} publicadas` },
    { n: ps.length ? `${Math.round((nPub / ps.length) * 100)}%` : "—", l: "Avance del calendario", sub: "publicadas sobre el total" },
    { n: tasa == null ? "—" : `${tasa}%`, l: "Aprobadas a la primera", sub: `${aprobaciones} aprobaciones · ${rechazos} rechazos`, c: "kpi-ambar" },
    { n: String(nLate), l: "Atrasadas", sub: `${nEv} registros en la bitácora`, c: nLate ? "kpi-rojo" : "" },
  ];

  return (
    <section className="metr">
      <h1>Métricas</h1>
      <p className="lead">Calculadas solo a partir de la bitácora: nadie las escribe a mano.</p>
      <div className="kpis" style={{ marginBottom: 16 }}>
        {kpis.map((k) => (
          <div key={k.l} className={`kpi ${k.c ?? ""}`}>
            <span className="mono-lbl">{k.l}</span>
            <b>{k.n}</b>
            <span>{k.sub}</span>
          </div>
        ))}
      </div>
      <div className="grid2">
        <div className="panel" style={{ minWidth: 0 }}><div className="panel-tit"><h2>Horas por etapa</h2><span className="hint">de «En curso» a «Listo»</span></div>
          {horas.length ? <Barras tono="ambar" filas={horas.map(([k, v]) => [k, v, `${v.toFixed(1)} h`])} /> : <p className="empty">Aún no hay etapas terminadas.</p>}</div>
        <div className="panel" style={{ minWidth: 0 }}><div className="panel-tit"><h2>Publicaciones por red</h2><span className="hint">publicadas / planificadas</span></div><Barras tono="listo" filas={redes} /></div>
        <div className="panel" style={{ minWidth: 0 }}><div className="panel-tit"><h2>Registros por persona</h2></div>{porPersona.length ? <Barras filas={porPersona} /> : <p className="empty">Sin registros.</p>}</div>
        <div className="panel" style={{ minWidth: 0 }}><div className="panel-tit"><h2>Piezas por tipo</h2></div><Barras filas={tipos} /></div>
      </div>
    </section>
  );
}
