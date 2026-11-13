# Bitácora Reels 3D

Trazabilidad de la producción de piezas (videos 3D, videos ATOM, imágenes y carruseles): quién hizo qué, cuándo y con qué evidencia, con avisos por WhatsApp a los socios.

Stack: Next.js 15 (App Router) · TypeScript · Prisma 6 · MySQL · NextAuth v5 (Google) · Vercel.

## Qué hace el MVP

| Pantalla | Para qué |
| --- | --- |
| Tablero (`/`) | Todas las piezas con sus etapas, la etapa actual, el responsable, las redes (en verde las ya publicadas) y los atrasos. Filtros por tipo, red y estado. |
| Nueva pieza (`/nueva`) | Agrega un video 3D, video ATOM, imagen o carrusel, con sus redes, fecha, formato y serie. Avisa si el título se parece a otra pieza. |
| Por aprobar (`/aprobar`) | Lo único que necesita a un socio: ideas, guiones, videos y diseños en «En revisión». Se aprueba o rechaza con un clic (al rechazar, la nota es obligatoria). Las ideas del mes se aprueban todas de una vez. Nadie aprueba lo que él mismo mandó a revisión. |
| Registrar avance (`/registrar`) | Cambia el estado de una etapa. Pide enlace de Drive para «Listo», nota para «Rechazado» y no deja saltarse etapas. La publicación se registra red por red, con el enlace, quién publicó y la fecha y hora en que salió (puede ser anterior al registro; las dos quedan guardadas). |
| Mis pendientes (`/pendientes`) | Lo que le toca a cada socio. Las tareas de edición las ven Oswaldo y Leonard hasta que uno la marca «En curso». Los guiones por aprobar los ven los tres. |
| Ficha (`/pieza/[id]`) | Bitácora completa de la pieza, estado de la publicación en cada red y el historial de cambios de sus datos. |
| Corregir publicación (`/pieza/[id]/corregir`) | Si se pegó mal el enlace o la hora de una publicación, se corrige desde la ficha. No borra nada: agrega un registro con quién corrigió, cuándo y por qué, y la ficha muestra el enlace vigente. |
| Editar pieza (`/pieza/[id]/editar`) | Cambia título, fecha, redes, formato, duración o láminas, serie y carpeta de Drive. Cada campo que cambia queda en `CambioPieza` con quién y cuándo. El tipo no se edita porque de él dependen las etapas, y no se puede quitar una red donde ya se publicó. |
| Publicación (`/publicacion`) | Estado de las conexiones (Instagram y Facebook, YouTube, TikTok), lo que está en cola hoy, lo que hay que subir a mano y los últimos intentos con su error. Botones «Conectar YouTube» y «Conectar TikTok». |
| Rendimiento (`/rendimiento`) | Vistas a 24 h por horario y por red (mediana), publicaciones medidas y tendencia. Avisa si un horario rinde menos y permite probar otro durante 2 semanas. |
| Avisos WhatsApp (`/avisos`) | Preferencias de cada socio (todos los cambios, solo lo que le toca, pausado) y el historial de mensajes. |
| Métricas (`/metricas`) | Horas por etapa, registros por persona, publicaciones por red y piezas por tipo, calculadas desde la bitácora. |

Reglas de la bitácora:

- Las tablas `Evento` y `CambioPieza` solo admiten altas. La migración crea dos triggers de MySQL que rechazan cualquier UPDATE o DELETE. Corregir un error es registrar otro evento.
- La fecha y hora las pone MySQL y el autor sale de la sesión de Google (o del token del bot).
- Los tres socios tienen el mismo acceso. El usuario «Claude» (rol BOT) solo puede registrar guion, video, texto y diseño por API.

Etapas por tipo (en `src/lib/etapas.ts`):

| Tipo | Etapas |
| --- | --- |
| Video 3D | Idea (socios) → Guion (Claude, lo aprueba un socio) → Voz (automática, ElevenLabs por API) → Video final (Claude: voz, música y subtítulos; lo aprueba un socio o lo toma un editor) → Publicación |
| Video ATOM | Idea → Video ATOM (dueño de la licencia) → Revisión (editores) → Publicación |
| Imagen | Idea → Texto (Claude) → Diseño (Claude) → Revisión (editores) → Publicación |
| Carrusel | Idea → Guion de láminas (Claude) → Diseño de láminas (Claude) → Revisión (editores) → Publicación |

La etapa «Idea» solo pide aprobación cuando la pieza la propone Claude por API; las piezas creadas en la web empiezan con la idea aprobada.

Claude nunca aprueba: deja sus etapas «En revisión» y un socio las aprueba o rechaza en «Por aprobar» (o en la ficha). Al aprobar se reutiliza el enlace con el que se mandó a revisar.

«Editores» son los socios cuya área contiene «Edición». El dueño de la licencia de ATOM es `ATOM_OWNER_EMAIL` o, si no se define, el socio cuya área contiene «Sistemas».

## Puesta en marcha

### 1. Base de datos MySQL

Para empezar sirve el plan gratuito de MySQL de Aiven (1 GB de disco, sin tarjeta). Funciona cualquier MySQL 8.

1. Crea el servicio MySQL y copia la URL de conexión en `DATABASE_URL` (agrega `?sslaccept=strict` si el proveedor exige SSL).
2. Si al migrar aparece un error al crear los triggers, activa `log_bin_trust_function_creators` en la configuración avanzada del servicio y vuelve a migrar.

### 2. Inicio de sesión con Google

1. En Google Cloud Console → APIs y servicios → Credenciales, crea un «ID de cliente de OAuth» de tipo aplicación web.
2. URI de redirección autorizada: `https://TU-DOMINIO/api/auth/callback/google` (y `http://localhost:3000/api/auth/callback/google` para desarrollo).
3. Copia el ID y el secreto en `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.

### 3. Variables de entorno

Copia `.env.example` a `.env` y complétalo. Lo más importante:

- `SOCIOS`: correo:nombre:área:zona:teléfono de cada socio, separados por `;`. Solo esos correos pueden entrar.
- `AUTH_SECRET`: genera uno con `npx auth secret`.
- `CLAUDE_API_TOKEN`: un token largo y aleatorio (por ejemplo `openssl rand -hex 32`). Es la llave del bot.

### 4. Local

```bash
npm install
npm run db:migrate   # crea las tablas y los triggers
npm run db:seed      # socios, bot y las piezas que ya están en producción
npm run dev
```

### 5. Vercel

1. Importa el repositorio en Vercel.
2. Carga las mismas variables de entorno en el proyecto.
3. Vercel corre `npm run build`, que genera Prisma, aplica las migraciones pendientes (`prisma migrate deploy`) y construye. Así cada despliegue deja la base al día (no uses un script `vercel-build`: con Next.js, Vercel lo ignora).
4. El plan Hobby de Vercel es solo para uso no comercial; para el negocio corresponde Pro.
5. La app ya pide inicio de sesión con Google. Desactiva la «Vercel Authentication» del proyecto (Settings → Deployment Protection) o usa un dominio propio; si no, Oswaldo, Leonard y la API de Claude se encuentran con el login de Vercel antes que con el de la app.

## WhatsApp

Los avisos salen por la API de WhatsApp Cloud de Meta. Sin configurar, se guardan en la bitácora y se ven en `/avisos`, pero no se envían.

1. En Meta for Developers crea una app de tipo Business y agrega WhatsApp. Registra el número del equipo.
2. Crea una plantilla de categoría **Utilidad** llamada `aviso_bitacora`, idioma español, con este cuerpo:
   `Bitácora Reels 3D: {{1}}`
3. Cuando Meta la apruebe, carga `WHATSAPP_TOKEN` (token permanente de un usuario del sistema) y `WHATSAPP_PHONE_NUMBER_ID`.
4. Cada socio pone su número con código de país en `/avisos`.

5. **Estados de entrega**: en la app de Meta → WhatsApp → Configuración → Webhook, URL `https://TU-DOMINIO/api/whatsapp/webhook`, token de verificación igual a `WHATSAPP_VERIFY_TOKEN` (lo inventas), y suscribe el campo `messages`. Con `META_APP_SECRET` (app → Configuración básica → Clave secreta) se comprueba la firma. En `/avisos` cada aviso muestra si quedó entregado, leído o fallido, con el motivo.

Meta cobra cada mensaje de plantilla según el país de quien lo recibe. Con unas 30 piezas al mes, 6 cambios por pieza y 3 socios son unos 500 avisos al mes.

## Voz y archivos

- **Voz**: la app llama a ElevenLabs con los ajustes del «Estándar de voz y texto» (estabilidad 35 %, similitud 70 %, estilo 0, velocidad 1,0, speaker boost, MP3 192 kbps). Carga `ELEVENLABS_API_KEY` y `ELEVENLABS_VOICE_ID` en Vercel. La respuesta trae el MP3 y la alineación por carácter, que el motor usa para sincronizar boca, animaciones y subtítulos.
- **Archivos**: videos finales, audios y portadas van a Vercel Blob. En Vercel → Storage → Create → Blob, conéctalo al proyecto (crea `BLOB_READ_WRITE_TOKEN`). En «Por aprobar» y en la ficha el video se reproduce ahí mismo.
- Para que Claude llegue a la app y suba archivos desde la nube, agrega en claude.ai → Configuración → Capacidades los dominios de la app y `blob.vercel-storage.com`.

## Publicación automática

Cada espacio tiene sus horarios de publicación (por defecto 12:30, 18:30 y 21:00, hora de Ecuador; se editan en los ajustes del espacio). Cuando un socio aprueba el «Video final», la pieza recibe su día y hora exactos (`publicarEn`): el siguiente horario libre de su espacio a partir de su fecha de publicación. La hora se puede cambiar en la ficha.

Una tarea programada de Claude llama a `POST /api/publicar` desde 15 minutos antes de cada horario, cada pocos minutos, hasta que sale lo de esa franja y no queda nada «procesando». Se publican las piezas **Video 3D** con el «Video final» aprobado cuya hora ya llegó. La respuesta trae `pasos`, `pendientes` (redes procesando), `esperando` (lo que sale en los próximos 75 minutos, con su hora) y `proximas` (las 5 publicaciones siguientes).

| Red | Cómo |
|---|---|
| Instagram | API de Instagram con inicio de sesión de Facebook: contenedor de Reel con la URL del video en Blob → Meta lo procesa → se publica. |
| Facebook | Reels de la página: iniciar → subir por URL → publicar. |
| YouTube | Short público con la API de datos de YouTube (permiso del canal guardado al pulsar «Conectar YouTube»). |
| TikTok | Publicación directa con la Content Posting API: inicia la publicación, sube el video en trozos y consulta el estado hasta que termina. Necesita la cuenta conectada en el espacio y los datos de TikTok confirmados en la ficha (privacidad, comentarios, dúos, stitch, contenido comercial); sin confirmar, la pieza muestra «TikTok: falta confirmar». Sin cuenta conectada queda a mano, como antes: «lista para subir» con el video y el texto en la ficha, y llega un WhatsApp. |

Cada publicación queda en la bitácora a nombre de Claude con su enlace, y avisa por WhatsApp. Si una red falla, se reintenta hasta 3 veces y el error se ve en `/publicacion`. Los textos de cada red se editan en la ficha («Textos para publicar»); Claude los carga con `PATCH /api/piezas/:id`.

Configuración:
1. **Meta**: cuenta de Instagram profesional vinculada a la página de Facebook. En el Business Manager, al usuario del sistema asígnale la página y la cuenta de Instagram con control total y genera un token que no caduque, con la app de la Bitácora y los permisos `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` y `business_management`. Cárgalo en `META_PUBLICAR_TOKEN` y el id de la página en `FB_PAGE_ID`.
2. **YouTube**: en el proyecto de Google Cloud del login, activa «YouTube Data API v3», agrega la URI de redirección `https://TU-DOMINIO/api/youtube/callback` y pon la pantalla de consentimiento en producción (en modo de prueba el permiso vence a los 7 días). Luego, en `/publicacion`, «Conectar YouTube» con la cuenta dueña del canal.

3. **TikTok**: en TikTok for Developers, app con **Login Kit** y **Content Posting API** («Direct Post» activado), scopes `user.info.basic`, `video.publish` y `video.upload`, y el redirect URI `https://TU-DOMINIO/api/tiktok/callback`. Carga `TIKTOK_CLIENT_KEY` y `TIKTOK_CLIENT_SECRET` en Vercel. Luego, en Espacios → Configurar → Cuentas del espacio, «Conectar TikTok». Los tokens se guardan cifrados con `AUTH_SECRET` (si cambia, hay que volver a conectar) y el `access_token` se renueva solo.
   - Mientras la app no pase la auditoría de TikTok solo se puede publicar en «Solo yo» (y la cuenta de TikTok debe estar en privado). Cuando la aprueben, pon `TIKTOK_AUDITADA=1`.
   - El video se sube desde el servidor (`FILE_UPLOAD`). Cuando el dominio esté verificado en «URL properties» de la app de TikTok, pon `TIKTOK_DOMINIO_VERIFICADO=1` y TikTok lo bajará de `APP_URL/api/tiktok/video/:id` (`PULL_FROM_URL`).
   - Límites que respeta la app: 6 inicios por minuto y 15 posts al día por cuenta.

### Imágenes y carruseles

Siguen el mismo camino que el video, con láminas: idea → textos o guion de láminas → arte final → publicación.

1. **Guion**: Claude escribe `laminas.json` (`titulo`, `formato` 1080x1350 o 1080x1080 y `laminas` con `n`, `rol`, `titular` de hasta 8 palabras, `texto` de hasta 30, `cifra` y `visual`; un carrusel lleva de 5 a 10 y una imagen 1), lo sube y registra `guion EN_REVISION` con «Archivos: laminas=<url>» en la nota. La Bitácora lo valida antes de aceptarlo.
2. **Arte final**: el motor saca un PNG por lámina (`motor/laminas/`, ver su README) y `entregar-laminas` llama a `POST /api/piezas/:id/laminas`. La ficha y «Por aprobar» muestran la galería.
3. **Publicación**: al aprobar el arte final la pieza recibe su hora, igual que un video. Instagram: carrusel (o imagen). Facebook: publicación con fotos en la página. TikTok: modo foto, solo con el dominio verificado (`TIKTOK_DOMINIO_VERIFICADO=1` y `APP_URL`); sin eso queda a mano. YouTube no aplica. Las láminas se sirven en JPEG desde `APP_URL/api/laminas/:id/:n`, que es la dirección que leen Instagram y TikTok: verifica ese dominio en «URL properties» de la app de TikTok.

### Horarios según estadísticas

- `/api/publicar` mide cada publicación a las 24 h y a las 72 h (tabla `Metrica`): insights de Instagram y de los reels de Facebook, y `videos.list` de YouTube. TikTok se mide cuando la cuenta tenga el scope `video.list` (app aprobada). La respuesta trae `medidas`.
- `/rendimiento` compara los horarios del espacio con la mediana de vistas a 24 h. Solo compara horarios con 8 publicaciones medidas o más. Si uno rinde menos del 70 % de los otros durante 3 semanas seguidas, propone probar otro durante 2 semanas; el cambio lo confirma un socio.
- `GET /api/rendimiento` (token de Claude) devuelve la tabla y el aviso de cada espacio, para el resumen semanal.

Pruebas (`npm test`): TikTok (tokens, ficha y troceo), láminas (validación de `laminas.json` y armado de Instagram y Facebook), rendimiento (mediana y regla del aviso) y horarios.

## API para Claude

Todas las llamadas llevan `Authorization: Bearer CLAUDE_API_TOKEN`. Para que Claude llegue a la API desde la nube, agrega el dominio de la app en claude.ai → Configuración → Capacidades (en la cuenta de cada socio que lo use).

```bash
# Piezas con su etapa actual
curl -H "Authorization: Bearer $TOKEN" https://TU-DOMINIO/api/piezas

# Proponer una pieza (entra con la idea «En revisión»; acepta "nota" con el gancho o la fuente)
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"titulo":"Fobos P1: Marte se va a quedar sin una luna","tipo":"VIDEO_3D","redes":["INSTAGRAM","TIKTOK","YOUTUBE","FACEBOOK"],"fechaPublicacion":"2026-11-06","formato":"Miniserie","duracionSeg":60}' \
  https://TU-DOMINIO/api/piezas

# Proponer el calendario del mes en lote: un solo WhatsApp con el enlace a «Por aprobar»
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezas":[{"titulo":"…","tipo":"VIDEO_3D","redes":["INSTAGRAM","TIKTOK"],"fechaPublicacion":"2026-12-01","nota":"Gancho: … · Fuente: …"}]}' \
  https://TU-DOMINIO/api/piezas

# Voz: con el guion aprobado, genera el MP3 y la alineación y deja «Voz» Lista
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezaId":3,"texto":"¿Sabías que…? <break time=\"0.5s\" /> …"}' https://TU-DOMINIO/api/voz

# Ficha completa (bitácora con notas y enlaces, p. ej. el motivo de un rechazo)
curl -H "Authorization: Bearer $TOKEN" https://TU-DOMINIO/api/piezas/3

# Enlace al motor más reciente (zip subido a Vercel Blob en «motor/»)
curl -H "Authorization: Bearer $TOKEN" https://TU-DOMINIO/api/motor

# Permiso de subida (1 hora) para el video final; luego se sube con put() de @vercel/blob/client
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezaId":3,"archivo":"final.mp4"}' https://TU-DOMINIO/api/subidas

# Registrar un avance de Claude (las etapas con aprobación solo quedan «En curso» o «En revisión»)
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezaId":3,"etapa":"guion","estado":"EN_REVISION","enlace":"https://drive.google.com/drive/folders/...","nota":"18 frases, 195 palabras"}' \
  https://TU-DOMINIO/api/eventos
```

## Estructura

```
prisma/schema.prisma          modelo de datos
prisma/migrations/            tablas + triggers de la bitácora
prisma/seed.ts                carga inicial
src/lib/etapas.ts             tipos, etapas, redes y quién responde por cada etapa
src/lib/estado.ts             cálculo del estado de cada pieza a partir de la bitácora
src/lib/registrar.ts          validación y registro de avances + avisos
src/lib/whatsapp.ts           envío por la API de WhatsApp Cloud
src/app/(app)/                pantallas (requieren sesión de socio)
src/app/api/                  API del bot y NextAuth
```
