import Link from "next/link";
import { ESTADO_N, TIPO_N } from "@/lib/etapas";
import { actual, atrasado } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { RedesChips, cls } from "@/components/ui";
import { diaLocal, horaLocal, zonaDe } from "@/lib/horarios";

export const dynamic = "force-dynamic";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const clave = (d: Date) => d.toISOString().slice(0, 10); // fechaPublicacion se guarda como día en UTC

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await socioActual();
  const { mes } = await searchParams;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: u.zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [y, m] = (/^\d{4}-\d{2}$/.test(mes ?? "") ? mes! : hoy.slice(0, 7)).split("-").map(Number);
  const inicio = new Date(Date.UTC(y, m - 1, 1));
  const diasMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const desfase = (inicio.getUTCDay() + 6) % 7; // lunes = 0
  const celdas = Math.ceil((desfase + diasMes) / 7) * 7;
  const mesClave = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const ant = mesClave(new Date(Date.UTC(y, m - 2, 1))), sig = mesClave(new Date(Date.UTC(y, m, 1)));
  const titulo = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", month: "long", year: "numeric" }).format(inicio);

  const esp = await espacioActivo(), tz = zonaDe(esp);
  // Una pieza con hora de publicación va en el día de esa hora (en la zona del espacio); las demás, en su fecha.
  const diaDe = (p: { publicarEn: Date | null; fechaPublicacion: Date }) => (p.publicarEn ? diaLocal(p.publicarEn, tz) : clave(p.fechaPublicacion));
  const horaDe = (p: { publicarEn: Date | null }) => (p.publicarEn ? horaLocal(p.publicarEn, tz) : "");
  const ps = (await piezasConEventos(esp.id)).filter((p) => diaDe(p).slice(0, 7) === mesClave(inicio));
  const porDia = new Map<string, typeof ps>();
  // Dentro del día, por hora; las que no tienen hora van al final.
  for (const p of ps.sort((a, b) => diaDe(a).localeCompare(diaDe(b)) || (horaDe(a) || "99").localeCompare(horaDe(b) || "99") || a.id - b.id)) {
    const k = diaDe(p);
    porDia.set(k, [...(porDia.get(k) ?? []), p]);
  }
  const publicadas = ps.filter((p) => !actual(p)).length;
  const atrasadas = ps.filter((p) => atrasado(p)).length;
  const enRevision = ps.filter((p) => actual(p)?.s === "EN_REVISION").length;
  const libres = Array.from({ length: diasMes }, (_, i) => clave(new Date(Date.UTC(y, m - 1, i + 1)))).filter((k) => k >= hoy && !porDia.has(k)).length;

  return (
    <section className="cal">
      <header className="cal-cab">
        <div>
          <h1 className="cal-titulo">{titulo}</h1>
          <p className="lead">Lo que se publica cada día. El color es el estado de la etapa en la que va cada pieza.</p>
        </div>
        <div className="cal-nav">
          <Link className="icon-btn" href={`/calendario?mes=${ant}`} aria-label="Mes anterior"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></Link>
          <Link className="btn ghost" href="/calendario">Hoy</Link>
          <Link className="icon-btn" href={`/calendario?mes=${sig}`} aria-label="Mes siguiente"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></Link>
          <Link className="btn" href="/nueva">Nueva pieza</Link>
        </div>
      </header>

      <div className="cal-resumen">
        <span><b className="mono">{ps.length}</b> piezas</span>
        <span><b className="mono">{publicadas}</b> publicadas</span>
        <span><b className="mono">{enRevision}</b> en revisión</span>
        <span className={atrasadas ? "late" : ""}><b className="mono">{atrasadas}</b> atrasadas</span>
        <span><b className="mono">{libres}</b> días sin pieza</span>
      </div>

      <div className="cal-grid" role="grid" aria-label={`Calendario de ${titulo}`}>
        {DIAS.map((d) => <div key={d} className="cal-sem" role="columnheader">{d}</div>)}
        {Array.from({ length: celdas }, (_, i) => {
          const n = i - desfase + 1;
          if (n < 1 || n > diasMes) return <div key={i} className="cal-dia fuera" aria-hidden="true" />;
          const k = clave(new Date(Date.UTC(y, m - 1, n)));
          const lista = porDia.get(k) ?? [];
          const fecha = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", weekday: "long", day: "numeric" }).format(new Date(`${k}T12:00:00Z`));
          return (
            <div key={i} role="gridcell" className={`cal-dia${k === hoy ? " hoy" : ""}${k < hoy ? " pasado" : ""}${lista.length ? "" : " vacio"}`} aria-label={fecha}>
              <span className="cal-num"><span className="cal-num-d">{n}</span><span className="cal-num-l">{fecha}</span></span>
              {lista.map((p) => {
                const cur = actual(p);
                const s = cur?.s ?? "LISTO";
                const hora = horaDe(p);
                return (
                  <Link key={p.id} href={`/pieza/${p.id}`} className={`cal-pieza ${cls(s)}${atrasado(p) ? " atrasada" : ""}`} title={`${hora ? `${hora} · ` : ""}${p.titulo} · ${cur ? `${cur.et.n}: ${ESTADO_N[cur.s]}` : "Publicada"}`}>
                    <span className="dot" />
                    <span className="cal-pieza-txt">
                      <b>{hora && <span className="cal-hora mono">{hora}</span>}{p.titulo}</b>
                      <small>{cur ? `${cur.et.n} · ${ESTADO_N[cur.s]}` : "Publicada"} · {TIPO_N[p.tipo]}</small>
                    </span>
                    <span className="cal-redes"><RedesChips p={p} /></span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      {!ps.length && <p className="empty" style={{ marginTop: 14 }}>No hay piezas este mes. <Link href="/nueva">Agrega la primera</Link>.</p>}
    </section>
  );
}
