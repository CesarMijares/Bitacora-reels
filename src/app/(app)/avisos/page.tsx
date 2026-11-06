import { db } from "@/lib/db";
import { fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { FormPrefs } from "@/components/FormPrefs";
import { FormTelefono } from "@/components/FormTelefono";
import { FormRegistrarWhatsApp } from "@/components/FormRegistrarWhatsApp";

export const dynamic = "force-dynamic";

export default async function Avisos({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const u = await socioActual();
  const { para } = await searchParams;
  const socios = await db.user.findMany({ where: { rol: "SOCIO" }, orderBy: { name: "asc" } });
  const notis = await db.notificacion.findMany({
    where: para ? { usuarioId: para } : {}, include: { usuario: true, evento: true }, orderBy: { createdAt: "desc" }, take: 60,
  });
  const configurado = !!process.env.WHATSAPP_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID;
  return (
    <section>
      <h1>Avisos por WhatsApp</h1>
      <p className="lead">Cada cambio de estado se avisa por WhatsApp a los socios, según lo que cada uno elija. El mensaje lleva la hora en la zona de quien lo recibe.</p>
      {!configurado && <p className="hint" style={{ marginBottom: 16 }}>WhatsApp todavía no está conectado: los avisos se guardan aquí pero no se envían. Ver «WhatsApp» en el README.</p>}
      <div className="wa-wrap">
        <div className="panel" style={{ minWidth: 0 }}>
          <h2>Mis avisos</h2>
          <FormPrefs modo={u.avisoModo} propios={u.avisoPropios} telefono={u.telefono} />
          <h2 style={{ marginTop: 24 }}>Socios</h2>
          {socios.map((s) => (
            <div className="socio" key={s.id}><div className="socio-head"><b>{s.name}</b><span className="ev-meta">{{ TODOS: "Todos los cambios", TURNO: "Solo cuando le toca, aprobaciones y rechazos", PAUSA: "Pausado" }[s.avisoModo]}</span></div>
              <FormTelefono id={s.id} telefono={s.telefono} /></div>
          ))}
          <h2 style={{ marginTop: 24 }}>Número de la Bitácora</h2>
          <p className="hint" style={{ marginTop: 0 }}>Si los avisos fallan con «(#133010) Account not registered», registra el número una sola vez con un PIN de 6 dígitos que inventes y guárdalo.</p>
          <FormRegistrarWhatsApp />
        </div>
        <div className="panel" style={{ minWidth: 0 }}>
          <h2>Mensajes</h2>
          <div className="seg">
            <a className="btn ghost" href="/avisos" aria-current={!para ? "page" : undefined} style={{ padding: "5px 11px" }}>Todos</a>
            {socios.map((s) => <a key={s.id} className="btn ghost" href={`/avisos?para=${s.id}`} style={{ padding: "5px 11px" }}>{s.name}</a>)}
          </div>
          <div className="chat">
            {notis.length ? notis.map((n) => (
              <div key={n.id} className={`bubble${/te toca a ti|aprobación/.test(n.texto) ? " turno" : ""}${n.evento.estadoNuevo === "RECHAZADO" ? " rech" : ""}`}>
                <div className="to">Para {n.usuario.name}{n.enviado ? "" : n.error ? ` · no enviado: ${n.error}` : ""}</div>
                {n.texto.split("\n").map((l, i) => i === 0 ? <b key={i}>{l.replace(/\*/g, "")}{"\n"}</b> : <span key={i}>{l}{"\n"}</span>)}
                <div className="meta">{fmt(n.createdAt, n.usuario.zonaHoraria)} {n.enviado ? "✓✓" : "·"}</div>
              </div>
            )) : <p className="empty">Todavía no hay avisos.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
