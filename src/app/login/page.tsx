import { signIn } from "@/auth";
import { Marca } from "@/components/Marca";
import { EscenaLogin } from "@/components/EscenaLogin";

export const metadata = { title: "Iniciar sesión · Crónicas del Tiempo · Bitácora" };

// Títulos de ejemplo para la escena (la página es pública: no lee la base de datos)
const TITULOS = [
  "Mito: un rayo nunca cae dos veces", "¿Y si la Tierra dejara de girar?", "¿Cuánta electricidad gasta la IA?",
  "Tu cuerpo brilla en la oscuridad", "Si la Tierra fuera una canica…", "Leónidas: lluvia de estrellas",
  "Mito: los murciélagos son ciegos", "La superluna que casi no notas", "El planeta que gira acostado",
  "Espacio: tus huesos en órbita", "Gemínidas: no vienen de un cometa", "Solsticio: el Sol parece detenerse",
];

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="login">
      <EscenaLogin titulos={TITULOS} />
      <div className="login-velo" />
      <div className="login-marca"><Marca /></div>

      <div className="login-capa">
        <section className="login-tesis">
          <span className="login-eti"><i />Producción en marcha</span>
          <h1>Tu contenido, <em>en órbita</em> todos los días.</h1>
          <p>Muse escribe el guion, pone la voz y arma el video. James aprueba cada etapa y la Bitácora publica cada video a su hora, con registro de todo.</p>
          <div className="login-etapas" aria-label="Etapas">
            <span><i style={{ background: "#8A93AD" }} />Idea</span>
            <span><i style={{ background: "#4DA3FF" }} />Guion</span>
            <span><i style={{ background: "#F2B53A" }} />Revisión</span>
            <span><i style={{ background: "#3DD68C" }} />Listo</span>
            <span><i style={{ background: "#B45CFF" }} />Publicado</span>
          </div>
        </section>

        <section className="login-panel" aria-labelledby="acceso">
          <div className="login-cab">
            <span className="mono-lbl">Espacio de trabajo · Crónicas del Tiempo</span>
            <h2 id="acceso">Inicia sesión</h2>
            <p>Usa la cuenta de Google con la que te invitaron al equipo.</p>
          </div>
          {error && <p className="login-err" role="alert">Ese correo no está autorizado. Pide acceso a quien te invitó.</p>}
          <form action={async () => { "use server"; await signIn("google", { redirectTo: "/" }); }}>
            <button className="gsi-material-button" type="submit">
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true" style={{ display: "block" }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Continuar con Google</span>
              </div>
            </button>
          </form>
          <div className="login-nota">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F2B53A" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
            <span>Solo entran los correos autorizados por un administrador. Si tu cuenta no aparece, pídele acceso a quien te invitó.</span>
          </div>
          <span className="login-pie">Al continuar aceptas los <a href="/terminos">términos de servicio</a> y la <a href="/privacidad">política de privacidad</a>.</span>
        </section>
      </div>
    </div>
  );
}
