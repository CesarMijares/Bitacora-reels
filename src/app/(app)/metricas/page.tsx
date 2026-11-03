import { db } from "@/lib/db";
import { ETAPAS, REDES, TIPO_N } from "@/lib/etapas";
import { actual, atrasado, publicadas, redesDe } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import type { TipoPieza } from "@prisma/client";

export const dynamic = "force-dynamic";

function Barras({ filas, sufijo = "" }: { filas: [string, number, string?][]; sufijo?: string }) {
  const m = Math.max(1, ...filas.map((f) => f[1]));
  return <div className="bars">{filas.map(([k, v, txt]) => (
    <div className="bar" key={k}><span>{k}</span><div className="track"><div className="fill" style={{ width: `${(v / m) * 100}%` }} /></div><span className="mono">{txt ?? `${v}${sufijo}`}</span></div>))}</div>;
}

export default async function Metricas() {
  await socioActual();
  const [ps, users, nEv] = await Promise.all([piezasConEventos(), db.user.findMany(), db.evento.count()]);
  const durs: Record<string, number[]> = {};
  for (const p of ps) for (const et of ETAPAS[p.tipo]) {
    const evs = p.eventos.filter((e) => e.etapa === et.k);
    const a = evs.find((e) => e.estadoNuevo === "EN_CURSO"), b = evs.filter((e) => e.estadoNuevo === "LISTO").pop();
    if (a && b && b.createdAt > a.createdAt) (durs[et.n] ??= []).push((+b.createdAt - +a.createdAt) / 36e5);
  }
  const horas = Object.entries(durs).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length] as [string, number]);
  const porPersona = users.map((u) => [u.name ?? "", ps.reduce((s, p) => s + p.eventos.filter((e) => e.usuarioId === u.id).length, 0)] as [string, number]);
  const redes = REDES.map((r) => { const plan = ps.filter((p) => redesDe(p).includes(r.k)).length, hecho = ps.filter((p) => publicadas(p)[r.k]).length;
    return [r.n, hecho, `${hecho}/${plan}`] as [string, number, string]; });
  const tipos = (Object.keys(TIPO_N) as TipoPieza[]).map((t) => [TIPO_N[t], ps.filter((p) => p.tipo === t).length] as [string, number]);
  const stats: [number, string][] = [
    [ps.length, "piezas en el calendario"], [ps.filter((p) => !actual(p)).length, "publicadas"], [ps.filter((p) => atrasado(p)).length, "atrasadas"],
    [nEv, "registros en la bitácora"], [ps.reduce((s, p) => s + p.eventos.filter((e) => e.estadoNuevo === "RECHAZADO").length, 0), "rechazos"],
  ];
  return (
    <section>
      <h1>Métricas</h1>
      <p className="lead">Calculadas solo a partir de la bitácora: nadie las escribe a mano.</p>
      <div className="statrow">{stats.map(([n, l]) => <div className="stat panel" style={{ padding: 14 }} key={l}><b>{n}</b><span>{l}</span></div>)}</div>
      <div className="grid2">
        <div className="panel" style={{ minWidth: 0 }}><h2>Horas promedio por etapa (de «En curso» a «Listo»)</h2>
          {horas.length ? <Barras filas={horas.map(([k, v]) => [k, v, `${v.toFixed(1)} h`])} /> : <p className="empty">Aún no hay etapas terminadas.</p>}</div>
        <div className="panel" style={{ minWidth: 0 }}><h2>Registros por persona</h2><Barras filas={porPersona} /></div>
        <div className="panel" style={{ minWidth: 0 }}><h2>Publicaciones por red</h2><Barras filas={redes} /><p className="hint">Publicadas / planificadas.</p></div>
        <div className="panel" style={{ minWidth: 0 }}><h2>Piezas por tipo</h2><Barras filas={tipos} /></div>
      </div>
    </section>
  );
}
