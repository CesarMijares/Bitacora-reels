/** Vista previa de un guion.json subido a Vercel Blob: bloques, frases y duración estimada. */
type Linea = { id?: number; bloque?: string; texto?: string };
type Guion = { titulo?: string; duracion_objetivo?: number; lineas?: Linea[] };

export const esGuionJson = (url: string) => /\.blob\.vercel-storage\.com\/.+\.json$/i.test(url);

/** Convierte *palabras* en resaltado, sin HTML crudo. */
function Resaltado({ t }: { t: string }) {
  return <>{t.split(/(\*[^*]+\*)/g).map((s, i) => (s.startsWith("*") && s.endsWith("*") && s.length > 2 ? <mark key={i}>{s.slice(1, -1)}</mark> : <span key={i}>{s}</span>))}</>;
}

export async function GuionPrevia({ url }: { url: string }) {
  let g: Guion | null = null;
  try {
    const r = await fetch(url, { next: { revalidate: 300 } });
    if (r.ok) g = (await r.json()) as Guion;
  } catch { /* sin vista previa */ }
  const lineas = Array.isArray(g?.lineas) ? g!.lineas!.filter((l) => typeof l.texto === "string") : [];
  if (!lineas.length) return <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">Ver guion</a>;

  const palabras = lineas.reduce((n, l) => n + l.texto!.replace(/\*/g, "").split(/\s+/).filter(Boolean).length, 0);
  const seg = Math.round(palabras / 2.5);
  // Agrupa frases seguidas del mismo bloque
  const bloques: { b: string; ls: Linea[] }[] = [];
  for (const l of lineas) {
    const b = l.bloque ?? "";
    if (bloques.length && bloques[bloques.length - 1].b === b) bloques[bloques.length - 1].ls.push(l);
    else bloques.push({ b, ls: [l] });
  }
  return (
    <div className="guion">
      <div className="guion-meta mono">
        <span>{lineas.length} frases</span><span>{palabras} palabras</span>
        <span>≈ {Math.floor(seg / 60)}:{String(seg % 60).padStart(2, "0")}{g?.duracion_objetivo ? ` de ${Math.floor(g.duracion_objetivo / 60)}:${String(g.duracion_objetivo % 60).padStart(2, "0")}` : ""}</span>
        <a className="ev-link" href={url} target="_blank" rel="noopener noreferrer">JSON</a>
      </div>
      <ol className="guion-bloques">
        {bloques.map((x, i) => (
          <li key={i}>
            {x.b && <span className="guion-b">{x.b}</span>}
            <p>{x.ls.map((l, k) => <span key={k}><Resaltado t={l.texto!} />{" "}</span>)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
