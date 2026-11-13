-- Horarios según estadísticas: métricas de cada publicación a las 24 h y a las 72 h, y la prueba de horario del espacio.
CREATE TABLE `Metrica` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `piezaId` INTEGER NOT NULL,
    `red` ENUM('INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'FACEBOOK', 'LINKEDIN') NOT NULL,
    `horario` VARCHAR(5) NOT NULL,
    `publicadoEn` DATETIME(3) NOT NULL,
    `corte` INTEGER NOT NULL,
    `horas` DOUBLE NOT NULL,
    `vistas` INTEGER NULL,
    `alcance` INTEGER NULL,
    `meGusta` INTEGER NULL,
    `comentarios` INTEGER NULL,
    `compartidos` INTEGER NULL,
    `guardados` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Metrica_createdAt_idx`(`createdAt`),
    UNIQUE INDEX `Metrica_piezaId_red_corte_key`(`piezaId`, `red`, `corte`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Metrica` ADD CONSTRAINT `Metrica_piezaId_fkey` FOREIGN KEY (`piezaId`) REFERENCES `Pieza`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Espacio` ADD COLUMN `pruebaHorario` JSON NULL;
