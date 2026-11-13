import type { Estado } from "@prisma/client";
import { ESTADO_N, ETAPAS, REDES, esAudioSubido, esVideoSubido, redN } from "@/lib/etapas";
import { RedIcono } from "@/components/RedIcono";
import { cuandoPub, esCorreccion, esInicio, fmt, publicadas, redesDe, type EventoU, type PiezaE } from "@/lib/estado";

export const cls = (s: Estado) => "s-" + ESTADO_N[s].replace(/ /g, "-");

export function Pill({ s, texto }: { s: Estado; texto?: string }) {
  return <span className={`pill ${cls(s)}`}><span className="dot" />{texto ?? ESTADO_N[s]}</span>;
}

export function RedesChips({ p }: { p: PiezaE }) {
  const P = publicadas(p);
  return (
    <span className="chips">
      {redesDe(p).map((k) => {
        const r = REDES.find((x) => x.k === k)!;
        return (
          <span key={k} className={`chip chip-red${P[k] ? " on" : ""}`} title={`${r.n}${P[k] ? " · publicado" : " · sin publicar"}`} aria-label={`${r.n}, ${P[k] ? "publicado" : "sin publicar"}`}>
            <RedIcono red={k} size={12} />{r.c}
          </span>
        );
      })}
    </span>
  );
}

export function Timeline({ p, eventos, tz }: { p: PiezaE; eventos: EventoU[]; tz: string }) {
  if (!eventos.length) return <ul className="timeline"><li className="empty" style={{ display: "block" }}>Todavía no hay movimientos.</li></ul>;
  return (
    <ul className="timeline">
      {eventos.map((ev) => {
        const et = ETAPAS[p.tipo].find((x) => x.k === ev.etapa);
        return (
          <li key={ev.id} className={cls(ev.estadoNuevo)}>
            <div className="when">{fmt(ev.createdAt, tz)}</div>
            <div className="rail"><i /></div>
            <div>
              <div className="ev-head">{ev.red ? (ev.estadoNuevo === "RECHAZADO" ? `Publicación en ${redN(ev.red)} anulada para volver a publicar` : ev.estadoNuevo !== "LISTO" ? `Listo para subir a ${redN(ev.red)}` : esCorreccion(p, ev) ? `Corrección en ${redN(ev.red)}${ev.publicadoEn ? ` · nueva hora ${fmt(ev.publicadoEn, tz)}` : ""}` : `Publicado en ${redN(ev.red)} el ${fmt(cuandoPub(ev), tz)}`) : ev.etapa === "publica" && ev.estadoAnterior === ev.estadoNuevo ? "Hora de publicación" : esInicio(ev) ? `${et?.n ?? ev.etapa}: inicia` : `${et?.n ?? ev.etapa}: ${ESTADO_N[ev.estadoAnterior]} → ${ESTADO_N[ev.estadoNuevo]}`}</div>
              <div className="ev-meta">{ev.usuario.name}{ev.origen === "API" ? " · por API" : ""}</div>
              {ev.nota && <div className="ev-note">{ev.nota}</div>}
              {ev.enlace && <a className="ev-link" href={ev.enlace} target="_blank" rel="noopener noreferrer">{ev.enlace.replace("https://", "")}</a>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Entregable para revisar: el video o el audio se reproducen ahí mismo (útil desde el celular); lo demás es un enlace. */
export function Entregable({ url }: { url: string }) {
  if (esVideoSubido(url))
    return <video src={url} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: "70vh", borderRadius: 8, background: "#000" }} />;
  if (esAudioSubido(url)) return <audio src={url} controls preload="metadata" style={{ width: "100%" }} />;
  return <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">Ver entregable</a>;
}
