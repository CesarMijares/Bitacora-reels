-- Espacios: un espacio por nicho, cada uno con sus cuentas, estilo y ritmo.
CREATE TABLE `Espacio` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(40) NOT NULL,
    `nombre` VARCHAR(80) NOT NULL,
    `nicho` VARCHAR(160) NOT NULL,
    `publico` VARCHAR(200) NOT NULL DEFAULT '',
    `promesa` VARCHAR(300) NOT NULL DEFAULT '',
    `idioma` VARCHAR(40) NOT NULL DEFAULT 'Español latino',
    `tono` VARCHAR(60) NOT NULL DEFAULT '',
    `estilo` VARCHAR(40) NOT NULL DEFAULT 'cosmos',
    `voz` VARCHAR(80) NOT NULL DEFAULT '',
    `musica` VARCHAR(60) NOT NULL DEFAULT '',
    `formatos` JSON NOT NULL,
    `fuentes` TEXT NOT NULL,
    `hashtags` VARCHAR(300) NOT NULL DEFAULT '',
    `reelsPorDia` INTEGER NOT NULL DEFAULT 1,
    `videoLargo` VARCHAR(20) NOT NULL DEFAULT 'no',
    `fbPageId` VARCHAR(40) NULL,
    `checklist` JSON NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Espacio_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- El espacio actual: todo lo existente pasa a «Ciencia 3D».
INSERT INTO `Espacio` (`id`, `slug`, `nombre`, `nicho`, `publico`, `promesa`, `idioma`, `tono`, `estilo`, `voz`, `musica`, `formatos`, `fuentes`, `hashtags`, `reelsPorDia`, `videoLargo`)
VALUES (1, 'ciencia-3d', 'Ciencia 3D', 'Divulgación científica con animación 3D', 'Curiosos de 18 a 34 años', 'Ciencia sorprendente explicada en menos de dos minutos.', 'Español latino', 'Curioso', 'cosmos', '', 'Asombro',
  '["Dato curioso", "Mito", "Escala", "Miniserie"]', 'NASA\nESA\nNational Geographic', '#ciencia #datoscuriosos #curiosidades #reels', 1, 'no');

ALTER TABLE `Pieza` ADD COLUMN `espacioId` INTEGER NOT NULL DEFAULT 1;
CREATE INDEX `Pieza_espacioId_idx` ON `Pieza`(`espacioId`);
ALTER TABLE `Pieza` ADD CONSTRAINT `Pieza_espacioId_fkey` FOREIGN KEY (`espacioId`) REFERENCES `Espacio`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- El permiso de YouTube pasa a guardarse por espacio.
UPDATE `Credencial` SET `clave` = 'youtube:1' WHERE `clave` = 'youtube';
