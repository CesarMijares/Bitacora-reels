import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad · Bitácora Reels 3D",
  description: "Qué datos usa la Bitácora Reels 3D, para qué y con quién se comparten.",
};

const ACTUALIZADA = "8 de noviembre de 2026";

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
          <li><b>YouTube</b> y <b>ElevenLabs</b> (publicación de videos y generación de la voz; no reciben datos personales de los socios).</li>
        </ul>
        <p>Algunos de estos proveedores almacenan la información fuera de Ecuador, principalmente en Estados Unidos.</p>

        <h2>6. Cuánto tiempo los guardamos</h2>
        <p>
          Los datos de cuenta y el número de WhatsApp se conservan mientras la persona sea socia del equipo. El registro de
          actividad no se edita ni se borra, porque es la prueba de quién aprobó cada entrega; se conserva mientras exista el proyecto.
        </p>

        <h2>7. Tus derechos</h2>
        <p>
          Conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador, puedes pedir acceso, rectificación, eliminación u
          oposición al tratamiento de tus datos, así como la portabilidad, escribiendo a <b>datos@iatalenthub.com</b>. Responderemos
          en el plazo que fija la ley. También puedes dejar de recibir avisos de WhatsApp en cualquier momento desde la página «Avisos».
        </p>

        <h2>8. Cambios</h2>
        <p>Si esta política cambia, actualizaremos la fecha de arriba y avisaremos a los socios.</p>
      </article>
    </div>
  );
}
