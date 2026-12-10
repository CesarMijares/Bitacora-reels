-- Bitácora Crónicas del Tiempo, 2026-12-10
-- Reestructuración: tipos VIDEO_3D / VIDEO_ATOM -> EPISODIO_LARGO / SHORT_YT.
-- Las piezas antiguas de Reels 3D (videos cortos) pasan a SHORT_YT.
-- El bot pasa de claude@bot.local a muse@bot.local.
-- Leonard y Oswaldo se desactivan: eso lo hace sincronizarUsuarios() en el seed / login,
-- no esta migración, para no borrar su historial en Evento.

UPDATE `Pieza` SET `tipo` = 'SHORT_YT' WHERE `tipo` IN ('VIDEO_3D', 'VIDEO_ATOM');

ALTER TABLE `Pieza` MODIFY COLUMN `tipo` ENUM('EPISODIO_LARGO', 'SHORT_YT', 'IMAGEN', 'CARRUSEL') NOT NULL;

UPDATE `User` SET `email` = 'muse@bot.local', `name` = 'Muse', `area` = 'Guion, narración y video por API'
WHERE `email` = 'claude@bot.local';
