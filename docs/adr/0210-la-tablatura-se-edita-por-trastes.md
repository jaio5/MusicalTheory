# ADR 0210 — La tablatura se edita por trastes

Fecha: 2026-12-14 · Estado: aceptada · Se apoya en:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md) (la tab y el capo) y
[ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md) (la hoja)

## Contexto

Con una nota del punteo elegida se podía quitar, cambiar de cuerda entre los sitios
donde suena **esa misma altura** y, con teclado, subirla o bajarla medio tono con
más y menos. Cambiar el número que se lee en la tablatura —«esto no es un 3, es un
5»— no se podía decir así: había que pensar en semitonos, y en un teléfono no había
manera, porque más, menos y `Mayús` con las flechas son teclas. Cambiar lo que dura
tampoco tenía botón.

Quien corrige una tablatura piensa en **cuerda y traste**. Se enseñaron tres
bocetos —una ficha junto a la nota, un teclado de trastes para el teléfono y pedir
el cambio a la IA— y se eligieron los dos primeros; el tercero ya existe
([ADR 0209](./0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md)).

## Decisión

**El traste se escribe, y la nota se queda en su cuerda.**

- `features/arrange/traste.ts` hace la cuenta al revés que la tablatura: de una
  cuerda y un traste, con el capo puesto, a la altura que guarda el punteo
  (`offsetEnElTraste`). Devuelve nulo donde no hay nota: fuera del mástil o fuera
  de lo que el punteo guarda.
- En «Lo elegido», con la tab a la vista, la nota lleva un mando **menos / «Cuerda
  2, traste 1» / más**. Un mando que no lleva a ninguna nota sale apagado.
- **Sin puntero fino sale además un teclado de trastes**, del 0 al 12 o hasta
  donde llegue el mástil con el capo. Con ratón y teclado no sale: el número se
  teclea sobre la nota.
- **Una cifra sobre la nota elegida escribe su traste** (`use-teclas-del-lienzo`).
  Dos cifras seguidas en la misma nota son un traste de dos cifras si caben en el
  mástil; cualquier otra tecla corta la cuenta. No hay reloj: se junta con la cifra
  anterior, tarde lo que tarde la segunda.
- Escribir un traste **cambia la altura y fija la cuerda en un solo paso del
  deshacer**.
- **Lo que dura** son cuatro botones —redonda, blanca, negra, corchea—, con tab o
  sin ella. Las otras tres duraciones del punteo siguen con `Mayús` y las flechas.

## Alternativas descartadas

- **Una ficha flotante junto a la nota**, como en el boceto. La nota vive en una
  fila que se desplaza y lo que se abre desde ahí tiene que ser un `popover`
  ([ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)); «Lo elegido»
  ya es el sitio donde se edita lo elegido y ya se abre al elegir. Los mandos son
  los del boceto; el sitio es el que había.
- **Que el teclado de trastes sustituya al transporte**, como en el boceto del
  teléfono. Es otra pieza fija abajo que compite con la barra de transporte, y
  mientras se corrige se quiere seguir pudiendo escuchar.
- **El teclado de trastes siempre a la vista.** Con puntero fino son trece botones
  para lo que se hace con una tecla.
- **Juntar las dos cifras por tiempo** (medio segundo, como otros editores). Mete
  un reloj en una tecla y falla a quien teclea despacio; el 1 y el 2 seguidos sobre
  la misma nota no tienen otra lectura útil.
- **Flechas arriba y abajo para cambiar de cuerda.** Los sitios donde suena la nota
  ya salen como botones en «Dónde se toca», con su traste a la vista.
- **Las siete duraciones.** No caben en una fila de la columna y las tres que
  faltan —semicorchea y los dos puntillos— son las que menos se escriben.

## Consecuencias

- Escribir un traste fija la cuerda: la tablatura deja de elegirla por esa nota
  hasta que se pulse «Que la elija la aplicación».
- En Do la prima no pasa del traste 20: el punteo guarda dos octavas sobre la
  tónica y el más se apaga ahí.
- No está probado a mano en un teléfono ni con un lector de pantalla; lo cubren
  los tests de `LoElegido`, `traste` y `use-teclas-del-lienzo.cifras`.
- Añadir una nota nueva escribiendo un traste en una cuerda vacía sigue sin
  existir: las notas se añaden tocando o desde la partitura.
