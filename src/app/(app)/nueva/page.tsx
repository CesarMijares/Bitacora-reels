import { db } from "@/lib/db";
import { ETAPAS, TIPO_N } from "@/lib/etapas";
import { nombreGrupo } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { FormNueva } from "@/components/FormNueva";
import type { TipoPieza } from "@prisma/client";

export default async function Nueva() {
  await socioActual();
  const users = await db.user.findMany();
  const etapasTxt = Object.fromEntries((Object.keys(TIPO_N) as TipoPieza[]).map((t) =>
    [t, ETAPAS[t].map((e) => `${e.n} (${nombreGrupo(e.grupo, users)})`).join(" → ")])) as Record<TipoPieza, string>;
  return (
    <section>
      <h1>Nueva pieza</h1>
      <p className="lead">Agrega al calendario un video, una imagen o un carrusel. Las etapas se arman solas según el tipo.</p>
      <FormNueva etapasTxt={etapasTxt} />
    </section>
  );
}
