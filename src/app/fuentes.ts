import localFont from 'next/font/local';

/**
 * Las tres letras de la aplicación, **servidas desde aquí** y no desde un CDN
 * ([adr/0070](../../docs/adr/0070-la-sala-encendida.md)): una identidad que
 * cambia según las letras que tenga instaladas el equipo no es una identidad.
 *
 * Cambiaron con el aspecto de juego
 * ([adr/0201](../../docs/adr/0201-recreo-la-interfaz-se-lee-como-un-juego.md)):
 *
 * - **Fredoka** para los títulos y los rótulos de los botones. Es redonda y
 *   gruesa, la letra de una ficha de juego, y a 500–700 se lee de lejos sin
 *   gritar.
 * - **Nunito** para todo lo demás: la misma familia de formas, con los remates
 *   redondos, para que un párrafo al lado de un título no parezca de otra casa.
 * - **Atkinson Hyperlegible Mono** para lo que se alinea en columna
 *   ([adr/0024](../../docs/adr/0024-la-interfaz-se-lee-primero.md)): se queda,
 *   porque una cifra de traste o de cents tiene que distinguir el «1» de la «l»
 *   y el «0» de la «O», y eso no lo da una letra redonda.
 *
 * Las dos primeras se precargan porque salen en cada pantalla; la monoespaciada
 * no, que solo la usan algunas y llega a tiempo con `swap`.
 *
 * Cada una deja su variable en el `<html>`, y `globals.css` las pide por su
 * nombre en `--font-display`, `--font-sans` y `--font-mono`. Así Tailwind no se
 * entera de cómo se cargan.
 */
export const titulos = localFont({
  src: './_fuentes/fredoka.woff2',
  variable: '--fuente-titulos',
  weight: '500 700',
  display: 'swap',
});

export const cuerpo = localFont({
  src: './_fuentes/nunito.woff2',
  variable: '--fuente-cuerpo',
  weight: '200 900',
  display: 'swap',
});

export const cifras = localFont({
  src: './_fuentes/atkinson-mono.woff2',
  variable: '--fuente-cifras',
  weight: '200 800',
  display: 'swap',
  preload: false,
  // La reserva de una monoespaciada tiene que ser otra monoespaciada: con Arial,
  // que es la de serie, las columnas de cents bailarían hasta que llegara.
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'Liberation Mono', 'monospace'],
});

/** Las tres variables juntas, para el `<html>`. */
export const CLASES_DE_FUENTES = `${titulos.variable} ${cuerpo.variable} ${cifras.variable}`;
