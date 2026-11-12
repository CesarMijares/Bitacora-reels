import { socioActual } from "@/lib/sesion";

export const metadata = { title: "Manual · Bitácora" };

export default async function Manual() {
  await socioActual();
  return (
    <section className="manual">
      <iframe className="manual-frame" src="/api/manual" title="Manual de la Bitácora" />
    </section>
  );
}
