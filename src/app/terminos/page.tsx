import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Términos de servicio · Bitácora Reels 3D",
  description: "Condiciones de uso de la Bitácora Reels 3D, herramienta interna de producción de IATALENTHUB.",
};

const ACTUALIZADOS = "13 de noviembre de 2026";

export default function Terminos() {
  return (
    <div className="wrap">
      <article className="panel" style={{ maxWidth: "72ch", margin: "0 auto" }}>
        <div className="brand">Bitácora Reels 3D<small>Términos de servicio</small></div>
        <p className="hint" style={{ marginTop: 8 }}>Última actualización: {ACTUALIZADOS}</p>

        <h2 style={{ marginTop: 24 }}>1. Qué es el servicio</h2>
        <p>
          La Bitácora Reels 3D es una herramienta interna de IATALENTHUB (César Enrique Mijares Guevara, Ecuador) para producir,
          aprobar y publicar los reels del proyecto «Bitácora Reels 3D». Solo pueden entrar los socios del equipo autorizados con su
          cuenta de Google.
        </p>

        <h2>2. Uso permitido</h2>
        <ul>
          <li>Registrar el avance de las piezas, aprobar o rechazar entregas y recibir avisos de trabajo.</li>
          <li>Publicar en las cuentas propias del proyecto (Instagram, Facebook, YouTube y TikTok) solo contenido que un socio aprobó.</li>
          <li>No se permite usar la herramienta para publicar en cuentas de terceros ni contenido que infrinja derechos de autor o las normas de cada red.</li>
        </ul>

        <h2>3. Servicios de terceros</h2>
        <p>
          Para publicar, la Bitácora usa las API de Meta y los <b>YouTube API Services</b>. Al usar la publicación en YouTube aceptas
          quedar obligado por los{" "}
          <a className="ev-link" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Términos del Servicio de YouTube</a>{" "}
          y la{" "}
          <a className="ev-link" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Política de Privacidad de Google</a>.
          El uso de Instagram y Facebook se rige por las condiciones de Meta.
        </p>
        <p>
          Para publicar en <b>TikTok</b>, la Bitácora usa Login Kit y la Content Posting API. Un socio conecta la cuenta de TikTok
          del espacio y, antes de cada publicación, elige quién puede ver el video, si permite comentarios, dúos y stitch, y declara
          si es contenido comercial. Al publicar aceptas los{" "}
          <a className="ev-link" href="https://www.tiktok.com/legal/page/row/terms-of-service/es" target="_blank" rel="noopener noreferrer">Términos de Servicio de TikTok</a>,
          su{" "}
          <a className="ev-link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noopener noreferrer">Confirmación de uso de música</a>{" "}
          y, si el video es contenido de marca, su{" "}
          <a className="ev-link" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noopener noreferrer">Política de contenido de marca</a>.
          La app usa de TikTok solo el perfil básico de la cuenta y el permiso para publicar videos; los tokens se guardan cifrados
          y la cuenta se puede desconectar en cualquier momento desde los ajustes del espacio.
        </p>

        <h2>4. Contenido</h2>
        <p>
          Los guiones, voces, videos y portadas son del proyecto. Cada socio responde por los enlaces y notas que registra. La
          bitácora de cambios no se edita ni se borra, para conservar la trazabilidad de cada aprobación.
        </p>

        <h2>5. Privacidad</h2>
        <p>
          El tratamiento de datos se explica en la <a className="ev-link" href="/privacidad">Política de privacidad</a>, incluido
          cómo revocar el acceso de la app a tu cuenta de Google y cómo desconectar la cuenta de TikTok.
        </p>

        <h2>6. Disponibilidad y cambios</h2>
        <p>
          Es una herramienta interna que se ofrece tal cual, sin garantías de disponibilidad. Podemos cambiar estos términos;
          actualizaremos la fecha de arriba y avisaremos a los socios.
        </p>

        <h2>7. Contacto</h2>
        <p>Escribe a <b>datos@iatalenthub.com</b>.</p>
      </article>
    </div>
  );
}
