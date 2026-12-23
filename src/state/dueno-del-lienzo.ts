/**
 * De quién es el lienzo que se ve: de quien no ha entrado, o de una cuenta.
 *
 * **Existe para que un navegador compartido no enseñe la canción de otro.** El
 * lienzo de componer se guarda en este navegador y no en el servidor
 * ([adr/0081](../../docs/adr/0081-el-lienzo-se-guarda-solo-en-el-navegador.md)),
 * así que era uno para todo el que se sentara delante: quien salía de su cuenta
 * dejaba su canción a la vista del siguiente.
 *
 * **Es un módulo aparte, y diminuto, a propósito.** Quien sabe quién mira es la
 * cuenta (`account.ts`), que va en todas las pantallas; quien guarda el lienzo es
 * el almacén del montaje, que pesa y solo lo baja componer. Si la cuenta
 * importara el almacén para avisarle, todas las pantallas cargarían el montaje;
 * así la cuenta escribe aquí y el almacén, cuando existe, escucha.
 */

/** El correo de quien mira, o nulo si no ha entrado. */
export type DuenoDelLienzo = string | null;

/** Indefinido hasta que la cuenta lo diga: hasta entonces no se lee ni se guarda nada. */
let actual: DuenoDelLienzo | undefined;

const alCambiar = new Set<(dueno: DuenoDelLienzo) => void>();
const alOlvidar = new Set<(correo: string) => Promise<void>>();

/** Quién mira, si ya se sabe. */
export function duenoDelLienzo(): DuenoDelLienzo | undefined {
  return actual;
}

/**
 * Lo dice la cuenta al saber quién mira, y otra vez cada vez que cambia.
 *
 * El correo, en minúsculas y sin espacios, que es como lo guarda el servidor: si
 * no, «Ana@…» y «ana@…» serían dos lienzos de la misma cuenta.
 */
export function ponerElDuenoDelLienzo(correo: string | null): void {
  const dueno = correo === null ? null : correo.trim().toLowerCase();
  if (dueno === actual) {
    return;
  }
  actual = dueno;
  for (const oyente of alCambiar) {
    oyente(dueno);
  }
}

/** Para el almacén del montaje: que le avisen cuando cambie quién mira. */
export function alCambiarElDuenoDelLienzo(oyente: (dueno: DuenoDelLienzo) => void): () => void {
  alCambiar.add(oyente);
  return () => {
    alCambiar.delete(oyente);
  };
}

/** Para el almacén del montaje: que le avisen antes de borrar lo de una cuenta. */
export function alOlvidarUnaCuenta(oyente: (correo: string) => Promise<void>): () => void {
  alOlvidar.add(oyente);
  return () => {
    alOlvidar.delete(oyente);
  };
}

/**
 * Borra de este navegador el lienzo de una cuenta. Lo llama borrar la cuenta.
 *
 * **Primero se para a quien lo guarda, después se borra.** Al revés, una
 * escritura pendiente —los 300 ms de espera, o el volcado al salir de la página—
 * lo volvería a escribir justo después de borrarlo.
 *
 * El almacén de IndexedDB se carga aquí y no arriba: este módulo lo baja toda
 * pantalla con la cuenta, y borrar se hace una vez en la vida de una cuenta.
 * Nunca lanza: la cuenta ya está borrada en el servidor, y un navegador que no
 * deja escribir no puede convertir eso en un error.
 */
export async function olvidarElLienzoDe(correo: string): Promise<void> {
  const dueno = correo.trim().toLowerCase();
  try {
    await Promise.all([...alOlvidar].map((oyente) => oyente(dueno)));
    const { claveDelLienzo, createLosLienzos } = await import('./session-storage');
    const clave = await claveDelLienzo(dueno);
    if (clave !== null) {
      await createLosLienzos().borrar(clave);
      // Y sus capas grabadas, que viven bajo la misma clave (adr/0279).
      const { createAlmacenDeCapas } = await import('./capas-guardadas');
      await createAlmacenDeCapas().vaciar(clave);
    }
  } catch {
    // Lo que no se haya podido borrar queda bajo la huella del correo, y solo lo
    // vuelve a ver quien cree otra cuenta con ese mismo correo en este navegador.
  }
}
