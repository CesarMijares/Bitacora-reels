-- Fecha y hora real de cada publicación (la que indica el socio). createdAt sigue siendo cuándo se registró.
-- Las publicaciones anteriores quedan con NULL y la app usa su createdAt.
ALTER TABLE `Evento` ADD COLUMN `publicadoEn` DATETIME(3) NULL;
