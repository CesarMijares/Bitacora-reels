-- Id del mensaje de WhatsApp en cada aviso y estados de entrega informados por Meta
ALTER TABLE `Notificacion` ADD COLUMN `waId` VARCHAR(120) NULL;
CREATE INDEX `Notificacion_waId_idx` ON `Notificacion`(`waId`);

CREATE TABLE `EntregaWhatsApp` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `waId` VARCHAR(120) NOT NULL,
    `estado` VARCHAR(20) NOT NULL,
    `destino` VARCHAR(30) NULL,
    `error` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EntregaWhatsApp_waId_idx`(`waId`),
    INDEX `EntregaWhatsApp_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
