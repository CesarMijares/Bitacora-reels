import Link from "next/link";
import { db } from "@/lib/db";
import { fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { FormPrefs } from "@/components/FormPrefs";
import { FormTelefono } from "@/components/FormTelefono";
import { FormRegistrarWhatsApp } from "@/components/FormRegistrarWhatsApp";
import { Simbolo } from "@/components/Marca";

export const dynamic = "force-dynamic";

type EstadoWa = "pendiente" | "fallo" | "enviado" | "entregado" | "leido";
const RANGO: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };
const DE_META: Record<string, EstadoWa> = { sent: "enviado", delivered: "entregado", read: "leido", failed: "fallo" };
const NOMBRE: Record<EstadoWa, string> = { pendiente: "Sin enviar", fallo: "Falló", enviado: "Enviado", entregado: "Entregado", leido: "Leído" };

/** Palomitas de WhatsApp: ✓ enviado, ✓✓ gris entregado, ✓✓ azul leído, ! rojo fallido. */
function Palomitas({ e }: { e: EstadoWa }) {
  if (e === "pendiente") return <svg className="wa-tick pend" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Sin enviar"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></svg>;
  if (e === "fallo") return <svg className="wa-tick fallo" width="15" height="15" viewBox="0 0 24 24" aria-label="Falló"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M12 7v6M12 16.5v.5" stroke="#0B141A" strokeWidth="2.4" strokeLinecap="round" /></svg>;
  if (e === "enviado") return <svg className="wa-tick" width="16" height="11" viewBox="0 0 16 11" aria-label="Enviado"><path d="M1.5 6 5 9.5l7.5-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  return (
    <svg className={`wa-tick${e === "leido" ? " leido" : ""}`} width="18" height="11" viewBox="0 0 18 11" aria-label={NOMBRE[e]}>
      <path d="M1 6l3.5 3.5L12 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 9.5 16.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.6 7.6 8.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Texto con el formato de WhatsApp: *negrita* y _cursiva_. */
function TextoWa({ t }: { t: string }) {
  return (
    <>
      {t.split("\n").map((linea, i) => (
        <span key={i} className="wa-linea">
          {linea.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((s, k) =>
            /^\*[^*]+\*$/.test(s) ? <b key={k}>{s.slice(1, -1)}</b> : /^_[^_]+_$/.test(s) ? <i key={k}>{s.slice(1, -1)}</i> : <span key={k}>{s}</span>)}
        </span>
      ))}
    </>
  );
}

const iniciales = (n?: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
const diaClave = (d: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const hora = (d: Date, tz: string) => new Intl.DateTimeFormat("es-EC", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);

export default async function Avisos({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const u = await socioActual();
  const tz = u.zonaHoraria;
  const { para } = await searchParams;
  const socios = await db.user.findMany({ where: { rol: "SOCIO" }, orderBy: { name: "asc" } });
  const elegido = socios.find((s) => s.id === para) ?? null;
  const notis = await db.notificacion.findMany({
    where: elegido ? { usuarioId: elegido.id } : {}, include: { usuario: true, evento: true }, orderBy: { createdAt: "desc" }, take: 60,
  });
  // Último aviso de cada socio, para la lista de chats
  const ultimos = await Promise.all(socios.map((s) => db.notificacion.findFirst({ where: { usuarioId: s.id }, orderBy: { createdAt: "desc" } })));
  const totales = await db.notificacion.groupBy({ by: ["usuarioId"], _count: { _all: true } });
  const configurado = !!process.env.WHATSAPP_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID;

  // Estado más avanzado que informó Meta para cada mensaje
  const ids = [...notis, ...ultimos].map((n) => n?.waId).filter(Boolean) as string[];
  const entregas = ids.length ? await db.entregaWhatsApp.findMany({ where: { waId: { in: ids } } }) : [];
  const mejor = new Map<string, { estado: string; error: string | null }>();
  for (const e of entregas) {
    const prev = mejor.get(e.waId);
    if (!prev || (RANGO[e.estado] ?? 0) > (RANGO[prev.estado] ?? 0)) mejor.set(e.waId, { estado: e.estado, error: e.error });
  }
  const estadoDe = (n: { enviado: boolean; error: string | null; waId: string | null }): { e: EstadoWa; error: string | null } => {
    const m = n.waId ? mejor.get(n.waId) : undefined;
    if (m) return { e: DE_META[m.estado] ?? "enviado", error: m.error };
    if (n.enviado) return { e: "enviado", error: null };
    return { e: n.error ? "fallo" : "pendiente", error: n.error };
  };
  const recientes = await db.entregaWhatsApp.findMany({ orderBy: { createdAt: "desc" }, take: 12 });

  // Mensajes en orden cronológico, agrupados por día
  const hoy = diaClave(new Date(), tz), ayer = diaClave(new Date(Date.now() - 864e5), tz);
  const dias: { k: string; ns: typeof notis }[] = [];
  for (const n of [...notis].reverse()) {
    const k = diaClave(n.createdAt, tz);
    if (dias.at(-1)?.k === k) dias.at(-1)!.ns.push(n); else dias.push({ k, ns: [n] });
  }
  const etiquetaDia = (k: string) => k === hoy ? "Hoy" : k === ayer ? "Ayer"
    : new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${k}T12:00:00Z`));

  const Avatar = ({ s }: { s: (typeof socios)[number] }) => s.image
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className="wa-av" src={s.image} alt="" width={40} height={40} referrerPolicy="no-referrer" />
    : <span className="wa-av">{iniciales(s.name)}</span>;

  return (
    <section className="wa-pagina">
      <header className="wa-cab">
        <div>
          <h1>Avisos por WhatsApp</h1>
          <p className="lead">Cada cambio de estado se avisa a los socios según lo que cada uno elija, con la hora en su zona.</p>
        </div>
        <ul className="wa-leyenda" aria-label="Estados de los mensajes">
          <li><Palomitas e="enviado" /> Enviado</li>
          <li><Palomitas e="entregado" /> Entregado</li>
          <li><Palomitas e="leido" /> Leído</li>
          <li><Palomitas e="fallo" /> Falló</li>
        </ul>
      </header>
      {!configurado && <p className="hint" style={{ marginBottom: 16 }}>WhatsApp todavía no está conectado: los avisos se guardan aquí pero no se envían.</p>}

      <div className="wa-app">
        {/* Lista de chats */}
        <nav className="wa-lista" aria-label="Chats">
          <div className="wa-lista-cab">Chats</div>
          <Link href="/avisos" className={`wa-item${!elegido ? " activo" : ""}`} aria-current={!elegido ? "page" : undefined}>
            <span className="wa-av wa-av-marca"><Simbolo /></span>
            <span className="wa-item-txt"><b>Todos los avisos</b><small>{socios.length} socios · últimos 60 mensajes</small></span>
          </Link>
          {socios.map((s, i) => {
            const n = ultimos[i];
            const est = n ? estadoDe(n) : null;
            const total = totales.find((t) => t.usuarioId === s.id)?._count._all ?? 0;
            return (
              <Link key={s.id} href={`/avisos?para=${s.id}`} className={`wa-item${elegido?.id === s.id ? " activo" : ""}`} aria-current={elegido?.id === s.id ? "page" : undefined}>
                <Avatar s={s} />
                <span className="wa-item-txt">
                  <span className="wa-item-fila"><b>{s.name}</b>{n && <small className="mono">{diaClave(n.createdAt, tz) === hoy ? hora(n.createdAt, tz) : diaClave(n.createdAt, tz) === ayer ? "Ayer" : diaClave(n.createdAt, tz).slice(5).split("-").reverse().join("/")}</small>}</span>
                  <span className="wa-item-fila">
                    <small className="wa-prev">{est && <Palomitas e={est.e} />}{n ? n.texto.split("\n")[0].replace(/[*_]/g, "") : "Sin avisos todavía"}</small>
                    {total > 0 && <span className="wa-cuenta mono">{total}</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Conversación */}
        <div className="wa-chat">
          <header className="wa-head">
            {elegido ? <Avatar s={elegido} /> : <span className="wa-av wa-av-marca"><Simbolo /></span>}
            <span className="wa-head-txt">
              <b>{elegido ? elegido.name : "Todos los avisos"}</b>
              <small>{elegido ? (elegido.telefono ? `+${elegido.telefono.replace(/^\+/, "")}` : "Sin número de WhatsApp") : "Bitácora · cuenta de empresa"}</small>
            </span>
            <span className="wa-head-modo">{elegido ? { TODOS: "Todos los cambios", TURNO: "Solo su turno", PAUSA: "En pausa" }[elegido.avisoModo] : ""}</span>
          </header>
          <div className="wa-fondo" role="log" aria-label="Mensajes">
            <div className="wa-msgs">
              {dias.length ? dias.map((d) => (
                <div key={d.k} className="wa-dia">
                  <span className="wa-fecha">{etiquetaDia(d.k)}</span>
                  {d.ns.map((n) => {
                    const est = estadoDe(n);
                    return (
                      <div key={n.id} className="wa-burbuja">
                        {!elegido && <span className="wa-para">Para {n.usuario.name}</span>}
                        <TextoWa t={n.texto} />
                        <span className="wa-meta">{hora(n.createdAt, n.usuario.zonaHoraria)}<Palomitas e={est.e} /></span>
                        {est.e === "fallo" && est.error && <span className="wa-error">{est.error}</span>}
                      </div>
                    );
                  })}
                </div>
              )) : <p className="wa-vacio">Todavía no hay avisos.</p>}
            </div>
          </div>
          <footer className="wa-pie">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            Solo lectura: la Bitácora envía estos avisos sola.
          </footer>
        </div>
      </div>

      {/* Ajustes */}
      <div className="wa-ajustes">
        <div className="panel">
          <h2>Mis avisos</h2>
          <FormPrefs modo={u.avisoModo} propios={u.avisoPropios} telefono={u.telefono} />
        </div>
        <div className="panel">
          <h2>Números de los socios</h2>
          {socios.map((s) => (
            <div className="socio" key={s.id}><div className="socio-head"><b>{s.name}</b><span className="ev-meta">{{ TODOS: "Todos los cambios", TURNO: "Solo cuando le toca, aprobaciones y rechazos", PAUSA: "Pausado" }[s.avisoModo]}</span></div>
              <FormTelefono id={s.id} telefono={s.telefono} /></div>
          ))}
        </div>
        <div className="panel">
          <h2>Estados de entrega (Meta)</h2>
          {recientes.length ? (
            <ul className="wa-estados">
              {recientes.map((e) => (
                <li key={e.id}><Palomitas e={DE_META[e.estado] ?? "enviado"} /><span className="mono">{fmt(e.createdAt, tz)}</span><span>{e.destino ? `+${e.destino}` : "—"}</span>{e.error && <span className="err">{e.error}</span>}</li>
              ))}
            </ul>
          ) : <p className="hint" style={{ marginTop: 0 }}>Todavía no llegó ningún estado del webhook.</p>}
          <details className="wa-registro">
            <summary>Número de la Bitácora</summary>
            <p className="hint">Si los avisos fallan con «(#133010) Account not registered», registra el número una sola vez con un PIN de 6 dígitos que inventes y guárdalo.</p>
            <FormRegistrarWhatsApp />
          </details>
        </div>
      </div>
    </section>
  );
}
