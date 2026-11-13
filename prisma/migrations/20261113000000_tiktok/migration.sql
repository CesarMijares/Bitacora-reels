-- TikTok por API: datos que el socio confirma en la ficha (privacidad, interacciones, contenido comercial y aceptación).
-- Los tokens de la cuenta van cifrados en `Credencial` (clave tiktok:<espacio>); no hace falta otra tabla.
ALTER TABLE `Pieza` ADD COLUMN `tiktok` JSON NULL;
