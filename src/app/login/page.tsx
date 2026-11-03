import { signIn } from "@/auth";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="wrap">
      <div className="panel login">
        <div className="brand">Bitácora Reels 3D<small>Trazabilidad de producción</small></div>
        <p className="lead" style={{ margin: "16px auto" }}>Entra con la cuenta de Google que registraste como socio.</p>
        {error && <p className="err">Ese correo no está autorizado. Pide que lo agreguen a la lista de socios.</p>}
        <form action={async () => { "use server"; await signIn("google", { redirectTo: "/" }); }}>
          <button className="btn" type="submit">Entrar con Google</button>
        </form>
      </div>
    </div>
  );
}
