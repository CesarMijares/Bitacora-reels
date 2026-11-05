-- CreateTable
CREATE TABLE `CambioPieza` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `piezaId` INTEGER NOT NULL,
    `usuarioId` VARCHAR(191) NOT NULL,
    `campo` VARCHAR(40) NOT NULL,
    `antes` TEXT NULL,
    `despues` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CambioPieza_piezaId_createdAt_idx`(`piezaId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CambioPieza` ADD CONSTRAINT `CambioPieza_piezaId_fkey` FOREIGN KEY (`piezaId`) REFERENCES `Pieza`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `CambioPieza` ADD CONSTRAINT `CambioPieza_usuarioId_fkey` FOREIGN KEY (`usuarioId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- El historial de cambios tampoco se edita ni se borra.
CREATE TRIGGER `CambioPieza_sin_update` BEFORE UPDATE ON `CambioPieza`
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El historial de cambios no se edita';

CREATE TRIGGER `CambioPieza_sin_delete` BEFORE DELETE ON `CambioPieza`
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El historial de cambios no se borra';
