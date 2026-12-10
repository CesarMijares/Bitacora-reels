# Bitácora Crónicas del Tiempo

Trazabilidad de la producción de Crónicas del Tiempo (episodios largos y Shorts): quién hizo qué, cuándo y con qué evidencia, con avisos por WhatsApp solo para James.

Reestructurada 2026-12-10 desde Bitácora Reels 3D. El bot es Muse (no Claude), con token `MUSE_API_TOKEN`. Ya no hay videos 3D ni videos ATOM como tipos principales. Leonard y Oswaldo salen del esquema: único socio aprobador es James.

Stack: Next.js 15 (App Router) · TypeScript · Prisma 6 · MySQL · NextAuth v5 (Google) · Vercel.

## Qué hace

| Pantalla | Para qué |
| --- | --- |
| Tablero (`/`) | Todas las piezas con sus etapas, la etapa actual, el responsable, las redes (en verde las ya publicadas) y los atrasos. Filtros por tipo, red y estado. |
| Nueva pieza (`/nueva`) | Agrega un episodio largo o un Short, con sus redes, fecha, formato y serie. Avisa si el título se parece a otra pieza. |
| Registrar avance (`/registrar`) | Cambia el estado de una etapa. Pide enlace de Google Drive para «Listo» en guiones, ruta local en la nota para video/montaje/final, nota para «Rechazado» y no deja saltarse etapas. La publicación se registra red por red, con el enlace de cada una. |
| Mis pendientes (`/pendientes`) | Lo que le toca a James: guiones y videos por aprobar. |
| Ficha (`/pieza/[id]`) | Bitácora completa de la pieza y estado de la publicación en cada red. |
| Avisos WhatsApp (`/avisos`) | Preferencias de James y el historial de mensajes. |
| Métricas (`/metricas`) | Horas por etapa, registros por persona, publicaciones por red y piezas por tipo, calculadas desde la bitácora. |

Reglas de la bitácora:

- La tabla `Evento` solo admite altas. La migración crea dos triggers de MySQL que rechazan cualquier UPDATE o DELETE. Corregir un error es registrar otro evento.
- La fecha y hora las pone MySQL y el autor sale de la sesión de Google (o del token del bot).
- Solo James aprueba. El usuario «Muse» (rol BOT) solo puede registrar guion, narración, video, montaje, texto y diseño por API. Nunca aprueba: deja sus etapas «En revisión».

Etapas por tipo (en `src/lib/etapas.ts`), siguiendo la skill Animated Explainer Video:

| Tipo | Etapas |
| --- | --- |
| Episodio largo | Idea (James) → Guion (Muse) → Narración (Muse) → Imagen + Video (Muse) → Montaje + Calidad (Muse) → Video final (Muse, lo aprueba James) → Publicación (James, por YouTube Studio) |
| Short | Idea → Guion corto (Muse) → Narración (Muse) → Video (Muse) → Video final (Muse, lo aprueba James) → Publicación (James, por YouTube Studio) |
| Imagen | Texto (Muse) → Diseño (Muse) → Revisión (James) → Publicación |
| Carrusel | Guion de láminas (Muse) → Diseño de láminas (Muse) → Revisión (James) → Publicación |

## Almacenamiento

- **Sin Vercel Blob.** El plan gratuito de Vercel se agotó.
- Videos, Shorts, audios y portadas: todo en local (`workspace/cronicas-del-tiempo/delivery/`, `narration/`, `clips/`).
- Guiones: en Google Drive (nube). El enlace de Drive es el entregable de la etapa Guion.
- Publicación: largos y Shorts por YouTube Studio desde el archivo local. En Bitácora solo se registra el enlace, quién publicó y la fecha/hora real.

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

- `SOCIOS`: solo James — correo:nombre:área:zona:teléfono.
- `AUTH_SECRET`: genera uno con `npx auth secret`.
- `MUSE_API_TOKEN`: un token largo y aleatorio (por ejemplo `openssl rand -hex 32`). Es la llave del bot Muse. Antes se llamaba `CLAUDE_API_TOKEN`.

### 4. Migración desde Reels 3D

```bash
npm run db:migrate   # aplica 20261210000000_cronicas: VIDEO_3D/VIDEO_ATOM -> SHORT_YT, bot Claude -> Muse
npm run db:seed      # socios, bot y las piezas de Crónicas (Short 13 dic, Ep. 1 y Ep. 2)
npm run dev
```

### 5. Vercel

1. Importa el repositorio en Vercel.
2. Carga las mismas variables de entorno en el proyecto.
3. Comando de build: el de `package.json` (`prisma generate && next build`). Las migraciones se aplican aparte con `npm run db:migrate` apuntando a la base de producción.
4. El plan Hobby de Vercel es solo para uso no comercial; para el negocio corresponde Pro.

## WhatsApp

Los avisos salen por la API de WhatsApp Cloud de Meta, solo para James. Sin configurar, se guardan en la bitácora y se ven en `/avisos`, pero no se envían.

1. En Meta for Developers crea una app de tipo Business y agrega WhatsApp. Registra el número del equipo.
2. Crea una plantilla de categoría **Utilidad** llamada `aviso_bitacora`, idioma español, con este cuerpo:
   `Bitácora Crónicas: {{1}}`
3. Cuando Meta la apruebe, carga `WHATSAPP_TOKEN` (token permanente de un usuario del sistema) y `WHATSAPP_PHONE_NUMBER_ID`.
4. James pone su número con código de país en `/avisos`.

## API para Muse

Todas las llamadas llevan `Authorization: Bearer MUSE_API_TOKEN`.

```bash
# Piezas con su etapa actual
curl -H "Authorization: Bearer $TOKEN" https://TU-DOMINIO/api/piezas

# Agregar una pieza (por ejemplo, desde el calendario del mes)
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"titulo":"La Casa del Reloj — La casa que nunca duerme","tipo":"EPISODIO_LARGO","redes":["YOUTUBE"],"fechaPublicacion":"2026-12-20","formato":"Miniserie","duracionSeg":900}' \
  https://TU-DOMINIO/api/piezas

# Registrar un avance de Muse (guion en Drive)
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezaId":2,"etapa":"guion","estado":"EN_REVISION","enlace":"https://drive.google.com/drive/folders/...","nota":"Guion CT-SCR-001, 107 clips"}' \
  https://TU-DOMINIO/api/eventos

# Registrar un video final (archivo local, ruta en la nota)
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"piezaId":2,"etapa":"final","estado":"EN_REVISION","nota":"local: delivery/ep1.mp4"}' \
  https://TU-DOMINIO/api/eventos
```

## Estructura

```
prisma/schema.prisma          modelo de datos
prisma/migrations/            tablas + triggers de la bitácora
prisma/seed.ts                carga inicial (James, Muse, piezas de Crónicas)
src/lib/etapas.ts             tipos, etapas, redes y quién responde por cada etapa
src/lib/estado.ts             cálculo del estado de cada pieza a partir de la bitácora
src/lib/registrar.ts          validación y registro de avances + avisos
src/lib/whatsapp.ts           envío por la API de WhatsApp Cloud
src/app/(app)/                pantallas (requieren sesión de socio)
src/app/api/                  API del bot y NextAuth
```
