-- Bitácora Reels 3D — migración inicial para Vercel Postgres (Prisma Postgres)
-- 2026-12-10: Aiven MySQL en powered off, sin upgrade. Estructura extraída del esquema MySQL (rama mvp).
-- NOTA: las migraciones MySQL viejas siguen en prisma/migrations/ y NO son compatibles con Postgres,
-- por eso la build usa `prisma db push` (ver package.json) en vez de `prisma migrate deploy`.
-- Este archivo es la referencia SQL completa de lo que `db push` crea en la base Postgres vacía.
-- Para volver a `migrate deploy` en el futuro, habría que borrar las migraciones MySQL viejas
-- y dejar solo esta como migración inicial.

CREATE TYPE "Rol" AS ENUM ('SOCIO', 'BOT');
CREATE TYPE "TipoPieza" AS ENUM ('EPISODIO_LARGO', 'SHORT_YT', 'IMAGEN', 'CARRUSEL');
CREATE TYPE "Estado" AS ENUM ('PENDIENTE', 'EN_CURSO', 'EN_REVISION', 'LISTO', 'RECHAZADO');
CREATE TYPE "Red" AS ENUM ('INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'FACEBOOK', 'LINKEDIN');
CREATE TYPE "Origen" AS ENUM ('WEB', 'API');
CREATE TYPE "EstadoPub" AS ENUM ('PROCESANDO', 'PUBLICADO', 'ERROR', 'MANUAL');
CREATE TYPE "EstadoViral" AS ENUM ('PENDIENTE', 'ANALIZANDO', 'LISTO', 'ERROR');
CREATE TYPE "AvisoModo" AS ENUM ('TODOS', 'TURNO', 'PAUSA');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "rol" "Rol" NOT NULL DEFAULT 'SOCIO',
    "area" TEXT NOT NULL DEFAULT '',
    "zonaHoraria" TEXT NOT NULL DEFAULT 'America/Guayaquil',
    "telefono" TEXT NOT NULL DEFAULT '',
    "avisoModo" "AvisoModo" NOT NULL DEFAULT 'TODOS',
    "avisoPropios" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "Espacio" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "nicho" VARCHAR(160) NOT NULL,
    "publico" VARCHAR(200) NOT NULL DEFAULT '',
    "promesa" VARCHAR(300) NOT NULL DEFAULT '',
    "idioma" VARCHAR(40) NOT NULL DEFAULT 'Español latino',
    "tono" VARCHAR(60) NOT NULL DEFAULT '',
    "estilo" VARCHAR(40) NOT NULL DEFAULT 'cosmos',
    "voz" VARCHAR(80) NOT NULL DEFAULT '',
    "musica" VARCHAR(60) NOT NULL DEFAULT '',
    "formatos" JSONB NOT NULL,
    "fuentes" TEXT NOT NULL,
    "hashtags" VARCHAR(300) NOT NULL DEFAULT '',
    "reelsPorDia" INTEGER NOT NULL DEFAULT 1,
    "videoLargo" VARCHAR(20) NOT NULL DEFAULT 'no',
    "fbPageId" VARCHAR(40),
    "checklist" JSONB,
    "horarios" JSONB NOT NULL,
    "zonaHoraria" VARCHAR(60) NOT NULL DEFAULT 'America/Guayaquil',
    "pruebaHorario" JSONB,
    "redesPausadas" JSONB,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Espacio_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Espacio_slug_key" ON "Espacio"("slug");

INSERT INTO "Espacio" ("id", "slug", "nombre", "nicho", "publico", "promesa", "idioma", "tono", "estilo", "voz", "musica", "formatos", "fuentes", "hashtags", "reelsPorDia", "videoLargo", "horarios")
VALUES (1, 'ciencia-3d', 'Ciencia 3D', 'Divulgación científica con animación 3D', 'Curiosos de 18 a 34 años', 'Ciencia sorprendente explicada en menos de dos minutos.', 'Español latino', 'Curioso', 'cosmos', '', 'Asombro',
  '["Dato curioso", "Mito", "Escala", "Miniserie"]', 'NASA
ESA
National Geographic', '#ciencia #datoscuriosos #curiosidades #reels', 1, 'no', '["12:30", "18:30", "21:00"]');
SELECT setval(pg_get_serial_sequence('"Espacio"', 'id'), 1);

CREATE TABLE "Pieza" (
    "id" SERIAL NOT NULL,
    "titulo" VARCHAR(200) NOT NULL,
    "tipo" "TipoPieza" NOT NULL,
    "redes" JSONB NOT NULL,
    "formato" VARCHAR(40) NOT NULL,
    "fechaPublicacion" DATE NOT NULL,
    "duracionSeg" INTEGER,
    "laminas" INTEGER,
    "serie" VARCHAR(80),
    "parte" VARCHAR(20),
    "carpetaDrive" VARCHAR(500),
    "textos" JSONB,
    "publicarEn" TIMESTAMP(3),
    "tiktok" JSONB,
    "escena" VARCHAR(500),
    "escenaEn" TIMESTAMP(3),
    "vozPedida" TIMESTAMP(3),
    "renderTomado" TIMESTAMP(3),
    "render" JSONB,
    "espacioId" INTEGER NOT NULL DEFAULT 1,
    "creadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Pieza_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Pieza_espacioId_publicarEn_key" ON "Pieza"("espacioId", "publicarEn");
CREATE INDEX "Pieza_fechaPublicacion_idx" ON "Pieza"("fechaPublicacion");
CREATE INDEX "Pieza_espacioId_idx" ON "Pieza"("espacioId");

CREATE TABLE "Evento" (
    "id" SERIAL NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "etapa" VARCHAR(20) NOT NULL,
    "red" "Red",
    "usuarioId" TEXT NOT NULL,
    "estadoAnterior" "Estado" NOT NULL,
    "estadoNuevo" "Estado" NOT NULL,
    "nota" TEXT,
    "enlace" VARCHAR(500),
    "origen" "Origen" NOT NULL DEFAULT 'WEB',
    "ip" VARCHAR(64),
    "publicadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Evento_piezaId_etapa_idx" ON "Evento"("piezaId", "etapa");
CREATE INDEX "Evento_createdAt_idx" ON "Evento"("createdAt");

CREATE TABLE "CambioPieza" (
    "id" SERIAL NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "campo" VARCHAR(40) NOT NULL,
    "antes" TEXT,
    "despues" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CambioPieza_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CambioPieza_piezaId_createdAt_idx" ON "CambioPieza"("piezaId", "createdAt");

CREATE TABLE "Notificacion" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "canal" VARCHAR(20) NOT NULL DEFAULT 'whatsapp',
    "texto" TEXT NOT NULL,
    "enviado" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "waId" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Notificacion_usuarioId_createdAt_idx" ON "Notificacion"("usuarioId", "createdAt");
CREATE INDEX "Notificacion_waId_idx" ON "Notificacion"("waId");

CREATE TABLE "EntregaWhatsApp" (
    "id" SERIAL NOT NULL,
    "waId" VARCHAR(120) NOT NULL,
    "estado" VARCHAR(20) NOT NULL,
    "destino" VARCHAR(30),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EntregaWhatsApp_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EntregaWhatsApp_waId_idx" ON "EntregaWhatsApp"("waId");
CREATE INDEX "EntregaWhatsApp_createdAt_idx" ON "EntregaWhatsApp"("createdAt");

CREATE TABLE "PublicacionRed" (
    "id" SERIAL NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "red" "Red" NOT NULL,
    "estado" "EstadoPub" NOT NULL,
    "externoId" VARCHAR(120),
    "enlace" VARCHAR(500),
    "error" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PublicacionRed_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PublicacionRed_piezaId_red_key" ON "PublicacionRed"("piezaId", "red");

CREATE TABLE "Metrica" (
    "id" SERIAL NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "red" "Red" NOT NULL,
    "horario" VARCHAR(5) NOT NULL,
    "publicadoEn" TIMESTAMP(3) NOT NULL,
    "corte" INTEGER NOT NULL,
    "horas" DOUBLE PRECISION NOT NULL,
    "vistas" INTEGER,
    "alcance" INTEGER,
    "meGusta" INTEGER,
    "comentarios" INTEGER,
    "compartidos" INTEGER,
    "guardados" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Metrica_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Metrica_piezaId_red_corte_key" ON "Metrica"("piezaId", "red", "corte");
CREATE INDEX "Metrica_createdAt_idx" ON "Metrica"("createdAt");

CREATE TABLE "Credencial" (
    "clave" VARCHAR(60) NOT NULL,
    "valor" TEXT NOT NULL,
    "detalle" VARCHAR(200),
    "actualizado" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Credencial_pkey" PRIMARY KEY ("clave")
);

CREATE TABLE "Viral" (
    "id" SERIAL NOT NULL,
    "titulo" VARCHAR(200) NOT NULL,
    "videoUrl" VARCHAR(500) NOT NULL,
    "duracionSeg" DOUBLE PRECISION,
    "vistas" VARCHAR(40),
    "origen" VARCHAR(80),
    "nota" TEXT,
    "estado" "EstadoViral" NOT NULL DEFAULT 'PENDIENTE',
    "transcripcion" JSONB,
    "analisis" JSONB,
    "error" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "espacioId" INTEGER NOT NULL,
    "creadoPorId" TEXT NOT NULL,
    "piezaId" INTEGER,
    "analizadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Viral_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Viral_estado_idx" ON "Viral"("estado");
CREATE INDEX "Viral_espacioId_idx" ON "Viral"("espacioId");

CREATE TABLE "Account" (
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Account_pkey" PRIMARY KEY ("provider", "providerAccountId")
);

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VerificationToken_pkey" PRIMARY KEY ("identifier", "token")
);

ALTER TABLE "Pieza" ADD CONSTRAINT "Pieza_espacioId_fkey" FOREIGN KEY ("espacioId") REFERENCES "Espacio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Pieza" ADD CONSTRAINT "Pieza_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CambioPieza" ADD CONSTRAINT "CambioPieza_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CambioPieza" ADD CONSTRAINT "CambioPieza_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "Evento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PublicacionRed" ADD CONSTRAINT "PublicacionRed_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Metrica" ADD CONSTRAINT "Metrica_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Viral" ADD CONSTRAINT "Viral_espacioId_fkey" FOREIGN KEY ("espacioId") REFERENCES "Espacio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Viral" ADD CONSTRAINT "Viral_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Viral" ADD CONSTRAINT "Viral_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bitácora inalterable: Evento y CambioPieza solo admiten altas.
-- Corregir un error = registrar otro evento, nunca editar ni borrar.
-- Versión Postgres (PL/pgSQL) de los triggers MySQL originales.
CREATE OR REPLACE FUNCTION bitacora_sin_cambio() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La bitacora no se edita ni se borra: registra un evento nuevo';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Evento_sin_update" BEFORE UPDATE ON "Evento"
FOR EACH ROW EXECUTE FUNCTION bitacora_sin_cambio();
CREATE TRIGGER "Evento_sin_delete" BEFORE DELETE ON "Evento"
FOR EACH ROW EXECUTE FUNCTION bitacora_sin_cambio();
CREATE TRIGGER "CambioPieza_sin_update" BEFORE UPDATE ON "CambioPieza"
FOR EACH ROW EXECUTE FUNCTION bitacora_sin_cambio();
CREATE TRIGGER "CambioPieza_sin_delete" BEFORE DELETE ON "CambioPieza"
FOR EACH ROW EXECUTE FUNCTION bitacora_sin_cambio();
