# Láminas · arte final de imágenes y carruseles

Archivos para sumar al motor de reels 3D (`motor-reels-3d/`, en la raíz del zip). Se versionan aquí porque el motor
vive como `.zip` en Vercel Blob y no en este repositorio.

| Archivo | Qué hace |
|---|---|
| `laminas.html` | Plantilla: fondo oscuro, amarillo `#FFD84D`, Unbounded y Figtree, cifra grande y número de lámina. |
| `render-laminas.js` | Playwright: valida `laminas.json` y toma una captura PNG por lámina (`salida/lamina_01.png`…). |
| `entregar-laminas.mjs` | Sube las láminas a Blob y deja «Arte final» En revisión (`POST /api/piezas/<id>/laminas`). |
| `ejemplo/laminas.json` | Carrusel de ejemplo. |

## Instalar en el motor
1. Copia `laminas.html`, `render-laminas.js` y `entregar-laminas.mjs` a la raíz de `motor-reels-3d/`.
2. `npm i @fontsource/figtree @fontsource/unbounded @vercel/blob` (las fuentes ya las usa el motor).
3. En `bitacora.mjs`, agrega el comando:
   ```js
   // node bitacora.mjs entregar-laminas <id> salida/lamina_01.png … [--nota "…"]
   if (cmd === "entregar-laminas") {
     const { entregarLaminas } = await import("./entregar-laminas.mjs");
     const i = args.indexOf("--nota"), nota = i >= 0 ? args.splice(i, 2)[1] : undefined;
     await entregarLaminas(Number(args[0]), args.slice(1), nota);
   }
   ```
   (adapta `cmd` y `args` a como `bitacora.mjs` lee sus argumentos). Mientras tanto funciona solo: `node entregar-laminas.mjs <id> salida/lamina_*.png`.
4. Sube el zip nuevo como `motor-reels-3d-vN.zip`.

## Uso
```bash
node render-laminas.js laminas.json --marca "Ciencia 3D"          # salida/lamina_01.png …
node render-laminas.js laminas.json --fondos cuadros/             # fondo 3D: cuadros/fondo_01.png va detrás de la lámina 1
node bitacora.mjs entregar-laminas <id> salida/lamina_01.png salida/lamina_02.png …
```
- Formato 1080×1350; `"formato": "1080x1080"` en el guion para cuadrado.
- `*palabra*` en el titular o el texto sale en amarillo.
- Si un texto no entra, el tamaño baja solo; si aun así no entra, el render termina con error y dice qué lámina acortar.
- Fondo 3D (opcional): renderiza un cuadro con el motor (`node render.js preview <t>`), recórtalo a 1080×1350 y guárdalo como `fondo_NN.png`.
- Instagram y TikTok no aceptan PNG: la Bitácora sirve cada lámina en JPEG desde `/api/laminas/<id>/<n>` al publicar.
