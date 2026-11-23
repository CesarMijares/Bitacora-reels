-- Voz automática al aprobar el guion y trabajador de render en la laptop
ALTER TABLE `Pieza` ADD COLUMN `escena` VARCHAR(500) NULL,
    ADD COLUMN `escenaEn` DATETIME(3) NULL,
    ADD COLUMN `vozPedida` DATETIME(3) NULL,
    ADD COLUMN `renderTomado` DATETIME(3) NULL,
    ADD COLUMN `render` JSON NULL;
