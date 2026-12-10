import Link from "next/link";
import { socioActual } from "@/lib/sesion";
import { listaEspacios } from "@/lib/espacios";
import { VACIO } from "@/lib/espacios-datos";
import { FormEspacio } from "@/components/FormEspacio";

export default async function NuevoEspacio() {
  await socioActual();
  const otros = (await listaEspacios()).filter((e) => e.activo).reduce((s, e) => s + e.reelsPorDia, 0);
  return (
    <section className="esp">
      <nav className="esp-ruta" aria-label="Ruta"><Link href="/espacios">Espacios</Link><span aria-hidden="true">/</span><span>Nuevo</span></nav>
      <h1>Nuevo espacio</h1>
      <p className="lead">El perfil editorial decide cómo Muse escribe el guion, narra y arma cada video de este nicho. Después de crearlo conectas sus cuentas.</p>
      <FormEspacio v={VACIO} otros={otros} />
    </section>
  );
}
