import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad · Bitácora Reels 3D",
  description: "Qué datos usa la Bitácora Reels 3D, para qué y con quién se comparten.",
};

const ACTUALIZADA = "13 de noviembre de 2026";

export default function Privacidad() {
  return (
    <div className="wrap">
      <article className="panel" style={{ maxWidth: "72ch", margin: "0 auto" }}>
        <div className="brand">Bitácora Reels 3D<small>Política de privacidad</small></div>
        <p className="hint" style={{ marginTop: 8 }}>Última actualización: {ACTUALIZADA}</p>

        <h2 style={{ marginTop: 24 }}>1. Qué es esta aplicación</h2>
        <p>
          La Bitácora Reels 3D es una herramienta interna de trabajo. La usan únicamente los socios del equipo de producción de
          videos de IATALENTHUB para registrar el avance de cada pieza (idea, guion, voz, video y publicación), aprobar entregas y
          recibir avisos. No está abierta al público ni recoge datos de clientes, visitantes o seguidores de las redes sociales.
        </p>

        <h2>2. Responsable</h2>
        <p>
          César Enrique Mijares Guevara, que opera con el nombre comercial IATALENTHUB, en Ecuador. Para cualquier consulta sobre
          tus datos escribe a <b>datos@iatalenthub.com</b>.
        </p>

        <h2>3. Qué datos tratamos</h2>
        <ul>
          <li><b>Datos de cuenta de cada socio:</b> nombre, correo de Google y foto de perfil que entrega el inicio de sesión con Google.</li>
          <li><b>Número de WhatsApp</b> de cada socio y sus preferencias de avisos, para enviarle notificaciones de trabajo.</li>
          <li><b>Registro de actividad:</b> quién hizo cada cambio, cuándo, desde qué dirección IP, y las notas y enlaces que se adjuntan.</li>
          <li><b>Avisos de WhatsApp:</b> el texto enviado, su identificador y el estado de entrega que informa Meta (enviado, entregado, leído o fallido, con el motivo del error).</li>
          <li><b>Archivos de producción:</b> guiones, audios de voz, videos y portadas de las piezas.</li>
          <li><b>Credenciales técnicas</b> para publicar en las redes sociales del proyecto, guardadas de forma restringida.</li>
        </ul>

        <h2>4. Para qué los usamos</h2>
        <p>
          Solo para operar la herramienta: identificar a cada socio, llevar la trazabilidad de la producción, avisar por WhatsApp
          cuando una pieza cambia de estado y publicar los videos aprobados en las cuentas del proyecto. No vendemos ni cedemos
          datos, no hacemos publicidad con ellos y no los usamos para perfiles comerciales.
        </p>

        <h2>5. Con quién se comparten</h2>
        <p>Los datos se procesan con proveedores que prestan la infraestructura del servicio:</p>
        <ul>
          <li><b>Vercel</b> (alojamiento de la aplicación y de los archivos).</li>
          <li><b>Aiven</b> (base de datos).</li>
          <li><b>Google</b> (inicio de sesión).</li>
          <li><b>Meta Platforms</b> (envío de avisos por la API de WhatsApp Business y publicación en Instagram y Facebook).</li>
          <li><b>YouTube</b>, <b>TikTok</b> y <b>ElevenLabs</b> (publicación de videos y generación de la voz; no reciben datos personales de los socios).</li>
        </ul>
        <p>Algunos de estos proveedores almacenan la información fuera de Ecuador, principalmente en Estados Unidos.</p>

        <h2>6. YouTube API Services</h2>
        <p>
          La Bitácora usa los <b>YouTube API Services</b> para subir como Shorts, al canal del proyecto, los videos que un socio ya
          aprobó. Al conectar el canal y al usar esta función aceptas los{" "}
          <a className="ev-link" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Términos del Servicio de YouTube</a>{" "}
          y la{" "}
          <a className="ev-link" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Política de Privacidad de Google</a>.
        </p>
        <ul>
          <li><b>Qué datos usamos de YouTube:</b> el nombre e identificador del canal conectado (permiso de solo lectura) y el permiso para subir videos. No leemos videos, comentarios, suscriptores ni estadísticas de nadie.</li>
          <li><b>Qué guardamos:</b> el token de actualización del permiso (en la base de datos de acceso restringido; solo lo usa el servidor, nunca se muestra en la app), el nombre del canal y el identificador y enlace de cada Short que publicamos.</li>
          <li><b>Con quién se comparte:</b> con nadie. El video y su texto solo se envían a YouTube.</li>
          <li><b>Cómo revocar el acceso:</b> en cualquier momento desde la{" "}
            <a className="ev-link" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">configuración de seguridad de tu cuenta de Google</a>{" "}
            (Terceros con acceso a tu cuenta → Bitácora Reels 3D → Quitar acceso). Al revocarlo dejamos de publicar en YouTube y la app borra el token guardado en cuanto Google le informa que ya no es válido; si lo pides a <b>datos@iatalenthub.com</b>, también borramos el resto de datos de YouTube en un máximo de 7 días.</li>
        </ul>

        <h2>7. TikTok</h2>
        <p>
          La Bitácora usa <b>Login Kit</b> y la <b>Content Posting API</b> de TikTok para publicar, en la cuenta de TikTok que un
          socio conecta a cada espacio, los videos que un socio ya aprobó. El uso de TikTok se rige por sus{" "}
          <a className="ev-link" href="https://www.tiktok.com/legal/page/row/terms-of-service/es" target="_blank" rel="noopener noreferrer">Términos de Servicio</a>{" "}
          y su{" "}
          <a className="ev-link" href="https://www.tiktok.com/legal/page/row/privacy-policy/es" target="_blank" rel="noopener noreferrer">Política de Privacidad</a>.
        </p>
        <ul>
          <li><b>Qué datos usamos de TikTok:</b> el perfil básico de la cuenta conectada (identificador, nombre, usuario y foto de perfil) y los ajustes que TikTok permite a esa cuenta al publicar (opciones de privacidad, si admite comentarios, dúos y stitch, y la duración máxima del video). Además, el permiso para publicar videos y consultar si la publicación terminó. No leemos videos, seguidores, mensajes, comentarios ni estadísticas.</li>
          <li><b>Para qué:</b> para mostrar al socio en qué cuenta se va a publicar, para que elija la privacidad y las interacciones de cada video antes de publicarlo, y para subir el video con su texto.</li>
          <li><b>Qué guardamos:</b> los tokens de acceso y de actualización, el identificador de la cuenta (<i>open_id</i>) y sus fechas de vencimiento, <b>cifrados</b> en la base de datos de acceso restringido (solo los usa el servidor; nunca se muestran en la app); el usuario de la cuenta; lo que el socio confirmó para cada video (privacidad, comentarios, dúos, stitch, contenido comercial, quién lo aceptó y cuándo) y el identificador y el enlace de cada publicación. La foto de perfil no se guarda: se consulta a TikTok cada vez.</li>
          <li><b>Con quién se comparte:</b> con nadie. El video y su texto solo se envían a TikTok.</li>
          <li><b>Cómo desconectar la cuenta:</b> en la app, en Espacios → Configurar → Cuentas del espacio → TikTok → «Desconectar»: revocamos el permiso en TikTok y borramos los tokens al momento. También puedes quitar el acceso desde la app de TikTok (Ajustes y privacidad → Seguridad y permisos → Permisos de apps y servicios → Bitácora Reels 3D → Quitar acceso); en ese caso dejamos de publicar y la app borra los tokens en cuanto TikTok le informa que ya no son válidos. Si lo pides a <b>datos@iatalenthub.com</b>, borramos también el resto de datos de TikTok en un máximo de 7 días.</li>
        </ul>

        <h2>8. Cuánto tiempo los guardamos</h2>
        <p>
          Los datos de cuenta y el número de WhatsApp se conservan mientras la persona sea socia del equipo. El registro de
          actividad no se edita ni se borra, porque es la prueba de quién aprobó cada entrega; se conserva mientras exista el proyecto.
        </p>

        <h2>9. Tus derechos</h2>
        <p>
          Conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador, puedes pedir acceso, rectificación, eliminación u
          oposición al tratamiento de tus datos, así como la portabilidad, escribiendo a <b>datos@iatalenthub.com</b>. Responderemos
          en el plazo que fija la ley. También puedes dejar de recibir avisos de WhatsApp en cualquier momento desde la página «Avisos».
        </p>

        <h2>10. Cambios</h2>
        <p>Si esta política cambia, actualizaremos la fecha de arriba y avisaremos a los socios.</p>
        <p className="hint">Consulta también los <a className="ev-link" href="/terminos">Términos de servicio</a>.</p>
      </article>
    </div>
  );
}
