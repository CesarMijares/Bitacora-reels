/**
 * Carga inicial de los horarios de publicación: pone `publicarEn` a las piezas que ya están aprobadas y sin publicar,
 * con la regla del siguiente hueco libre (las atrasadas van al primer hueco libre desde ahora).
 * Se ejecuta en el build después de las migraciones. Es repetible: solo toca piezas sin hora.
 * Si falla no detiene el despliegue: `/api/publicar` da su hueco a las piezas sin hora en la siguiente llamada.
 */
import { db } from "../src/lib/db";
import { asignarHuecosPendientes } from "../src/lib/programar";

asignarHuecosPendientes()
  .then((n) => console.log(`Horarios de publicación: ${n} pieza${n === 1 ? "" : "s"} con hora nueva.`))
  .catch((e) => console.warn(`Horarios de publicación: no se pudo asignar ahora (${(e as Error).message}).`))
  .finally(() => db.$disconnect());
