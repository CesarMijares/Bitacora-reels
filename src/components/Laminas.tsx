import { laminasDeNota, urlGuionLaminas, validarLaminas, type TipoLaminas } from "@/lib/laminas";

/** Galería del arte final: las láminas en fila, se deslizan con el dedo, la rueda o el teclado (scroll-snap). */
export function GaleriaLaminas({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <div className="laminas" role="group" aria-label={`Arte final: ${urls.length} lámina${urls.length > 1 ? "s" : ""}`} tabIndex={0}>
      {urls.map((u, i) => (
        <figure key={u}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <a href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={`Lámina ${i + 1} de ${urls.length}`} loading={i ? "lazy" : undefined} /></a>
          <figcaption className="mono">{i + 1} / {urls.length}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Entregable de una etapa de láminas según su nota: la galería (arte final) o el guion de láminas. null si no aplica. */
export function EntregableLaminas({ etapa, nota, tipo }: { etapa: string; nota: string | null; tipo: TipoLaminas }) {
  if (etapa === "diseno") {
    const urls = laminasDeNota(nota);
    return urls.length ? <GaleriaLaminas urls={urls} /> : null;
  }
  const url = etapa === "guion" ? urlGuionLaminas(nota) : null;
  return url ? <LaminasPrevia url={url} tipo={tipo} /> : null;
}

const ROL: Record<string, string> = { portada: "Portada", dato: "Dato", explicacion: "Explicación", cierre: "Cierre" };

/** Vista previa de un laminas.json subido a Blob: cada lámina con su titular, texto, cifra y qué se ve. */
export async function LaminasPrevia({ url, tipo }: { url: string; tipo: TipoLaminas }) {
  const json = await fetch(url, { next: { revalidate: 300 } }).then((r) => (r.ok ? r.json() : null), () => null);
  const v = json ? validarLaminas(json, tipo) : null;
  if (!v) return <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">Ver laminas.json</a>;
  if (!v.ok) return (
    <div className="guion">
      <p className="err" role="alert">El laminas.json tiene errores:</p>
      <ul className="hint">{v.errores.map((e) => <li key={e}>{e}</li>)}</ul>
      <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">JSON</a>
    </div>
  );
  const g = v.datos;
  return (
    <div className="guion">
      <div className="guion-meta mono">
        <span>{g.laminas.length} lámina{g.laminas.length > 1 ? "s" : ""}</span><span>{g.formato.replace("x", "×")}</span>
        <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">JSON</a>
      </div>
      <ol className="guion-bloques lam-guion">
        {g.laminas.map((l) => (
          <li key={l.n}>
            <span className="guion-b">{l.n} · {ROL[l.rol]}</span>
            <p><b>{l.titular}</b>{l.cifra && <span className="lam-cifra mono">{l.cifra}</span>}</p>
            {l.texto && <p>{l.texto}</p>}
            <p className="hint">Se ve: {l.visual}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
