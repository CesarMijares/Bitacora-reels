-- Horarios de publicación: cada espacio tiene sus horarios y su zona horaria; cada pieza, su día y hora exactos.
-- (En MySQL la lista de horarios va en una columna JSON, igual que `formatos`.)
ALTER TABLE `Espacio`
    ADD COLUMN `horarios` JSON NULL,
    ADD COLUMN `zonaHoraria` VARCHAR(60) NOT NULL DEFAULT 'America/Guayaquil';
UPDATE `Espacio` SET `horarios` = JSON_ARRAY('12:30', '18:30', '21:00');
ALTER TABLE `Espacio` MODIFY `horarios` JSON NOT NULL;

ALTER TABLE `Pieza` ADD COLUMN `publicarEn` DATETIME(3) NULL;
CREATE UNIQUE INDEX `Pieza_espacioId_publicarEn_key` ON `Pieza`(`espacioId`, `publicarEn`);

-- La hora de las piezas ya aprobadas y sin publicar la pone `prisma/asignar-horarios.ts` (se ejecuta en el build,
-- después de las migraciones) con la regla del siguiente hueco libre de `src/lib/horarios.ts`.
