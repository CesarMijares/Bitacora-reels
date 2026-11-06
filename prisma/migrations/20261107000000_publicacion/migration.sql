-- Publicación automática en redes
ALTER TABLE `Pieza` ADD COLUMN `textos` JSON NULL;

CREATE TABLE `PublicacionRed` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `piezaId` INTEGER NOT NULL,
    `red` ENUM('INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'FACEBOOK', 'LINKEDIN') NOT NULL,
    `estado` ENUM('PROCESANDO', 'PUBLICADO', 'ERROR', 'MANUAL') NOT NULL,
    `externoId` VARCHAR(120) NULL,
    `enlace` VARCHAR(500) NULL,
    `error` TEXT NULL,
    `intentos` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PublicacionRed_piezaId_red_key`(`piezaId`, `red`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PublicacionRed` ADD CONSTRAINT `PublicacionRed_piezaId_fkey` FOREIGN KEY (`piezaId`) REFERENCES `Pieza`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `Credencial` (
    `clave` VARCHAR(60) NOT NULL,
    `valor` TEXT NOT NULL,
    `detalle` VARCHAR(200) NULL,
    `actualizado` DATETIME(3) NOT NULL,

    PRIMARY KEY (`clave`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
