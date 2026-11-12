-- Análisis de videos virales: un socio sube el video y Claude lo analiza para convertirlo en una pieza propia.
CREATE TABLE `Viral` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titulo` VARCHAR(200) NOT NULL,
    `videoUrl` VARCHAR(500) NOT NULL,
    `duracionSeg` DOUBLE NULL,
    `vistas` VARCHAR(40) NULL,
    `origen` VARCHAR(80) NULL,
    `nota` TEXT NULL,
    `estado` ENUM('PENDIENTE', 'ANALIZANDO', 'LISTO', 'ERROR') NOT NULL DEFAULT 'PENDIENTE',
    `transcripcion` JSON NULL,
    `analisis` JSON NULL,
    `error` TEXT NULL,
    `intentos` INTEGER NOT NULL DEFAULT 0,
    `espacioId` INTEGER NOT NULL,
    `creadoPorId` VARCHAR(191) NOT NULL,
    `piezaId` INTEGER NULL,
    `analizadoEn` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Viral_estado_idx`(`estado`),
    INDEX `Viral_espacioId_idx`(`espacioId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Viral` ADD CONSTRAINT `Viral_espacioId_fkey` FOREIGN KEY (`espacioId`) REFERENCES `Espacio`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Viral` ADD CONSTRAINT `Viral_creadoPorId_fkey` FOREIGN KEY (`creadoPorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Viral` ADD CONSTRAINT `Viral_piezaId_fkey` FOREIGN KEY (`piezaId`) REFERENCES `Pieza`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
