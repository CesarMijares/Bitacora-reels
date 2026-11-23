-- Redes en pausa por espacio (por ejemplo, una cuenta inhabilitada): la publicación automática no las usa.
ALTER TABLE `Espacio` ADD COLUMN `redesPausadas` JSON NULL;
