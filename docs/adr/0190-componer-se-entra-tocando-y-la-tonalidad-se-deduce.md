# ADR 0190 — Componer se entra tocando, y la tonalidad se deduce

Fecha: 2026-12-11 · Estado: aceptada · Revisa:
[ADR 0109](./0109-lo-que-se-da-por-hecho-al-empezar.md) (se entraba por Escribir) ·
Vuelve a: [ADR 0058](./0058-componer-se-descarga-por-partes.md) (lo que va en el
paquete de entrada es por donde se entra) · Se apoya en:
[ADR 0154](./0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)
(`tonalidadDeLoOido`), [ADR 0095](./0095-se-quita-componer-sencillo.md) (la
pantalla sencilla que la sacaba de los acordes, y se quitó), [ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
(lo que acierta el motor) y
[ADR 0188](./0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md) (la entrada
recomendada)

## Contexto

Quien la usa decidió el 11 de diciembre de 2026 que componer tiene que poder
empezarlo **alguien que no sabe música**: tocar con la guitarra, que se escriba
solo y corregir lo que no se pille. Y que se haga **simplificando el banco para
todos**, sin una pantalla aparte para principiantes.

Recorriéndolo con un navegador de verdad (el WAV de acordes como micro), la puerta
estaba cerrada antes de tocar:

- **Sin tonalidad no funcionaba ningún espacio.** Los cuatro pintaban «Empieza
  eligiendo la tonalidad», y Tocando además tenía su propio aviso, «Elige una
  tonalidad y toca». Se pide algo que quien empieza no sabe qué es.
- **Se entraba por Escribir** (ADR 0109), que escribe en grados sobre esa
  tonalidad: la primera pantalla era una lista de acordes para alguien que no sabe
  cuál poner.
- En un teléfono **la rueda de veinticuatro se abría sola** encima de todo: 41
  mandos a la vista en la primera carga, 24 de ellos la rueda.

El ADR 0109 entraba por Escribir por una razón que sigue siendo cierta: el
reconocedor de acordes duda con una guitarra de verdad. Pero lo que dejaba fuera es
peor: quien no sabe música no podía empezar.

## Decisión

### Se entra tocando, con todo plegado

`DEFAULT_BANCO.espacio` es `tocando`, y su reparto de fábrica pliega también la
rueda: lo único a la vista es la toma. **Lo guardado se respeta**: quien tenía su
reparto sigue con él, como ya hacía el ADR 0109.

### Tocar no pide tonalidad: se saca de lo tocado

`laTonalidadDeLaToma` (`state/apuntar-lo-tocado.ts`), al parar:

1. **La fijada manda.** Quien la eligió sabe lo que quiere.
2. **Acordes: de los acordes**, con `tonalidadDeLoOido`, que ya existía para Ideas
   y está medido con GuitarSet: las tonalidades donde caben, y entre ellas la que
   explica el primero, el último y lo que suena.
3. **Punteo: del histograma de notas** (`keyCandidates`), que con una melodía sí es
   fiable. **Una rítmica cuyos acordes no deciden no cae al histograma**: lo llena
   el motor de una voz, o lo que sonó al probar el sonido, y se queda sin
   tonalidad.
4. Si no hay de dónde, **no se fija ninguna** y se dice lo que se dice siempre: «No
   he podido leer ni un acorde (o nota)». Solo grabar no escribe grados y no la
   busca.

**La deducida se fija** (`pinKey`), **y solo si la toma ha escrito algo**: fijarla
sin escribir nada dejaba la barra en una tonalidad que nadie había visto decir. Se
fija para que la toma siguiente no se escriba en otra
y la canción no cambie sola. **Y se dice**: «Parece que tocas en A menor», con un
botón «Cambiar» que en el banco despliega la columna de la rueda y en un teléfono
abre el panel de «Más». Ponerla en silencio sería peor que pedirla: los acordes
saldrían raros sin manera de saber por qué.

En un teléfono, con Tocando delante, **la barra de la tonalidad no se abre sola**
(`seDeduce` en `BarraDeTonalidad`) y dice «la saco de lo que toques». Sigue ahí
para quien sí sabe cuál quiere.

Los demás espacios escriben sobre la tonalidad, y sin ella siguen ofreciendo por
dónde empezar (`EmpezarPorTonalidad`).

### Lo que va en el paquete de entrada

Vuelve a ser la toma, como en el ADR 0058: `TocarParaEscribir` se importa en la
pantalla y **el lienzo pasa a diferido**, pedido en reposo con el ensayo. Si la toma
llegase en diferido, la primera vista sería «Abriendo tocando…».

Por lo mismo, **la entrada del estudio se enseña antes de leer lo guardado** y se
quita después a quien la ocultó. Esperaba a leerlo, y siendo la toma lo primero que
se ve, aparecía al hidratar y movía la pantalla a todo el que llega
(`ComposeScreen.primera-pintura.test.tsx` lo cazó). Ahora el salto es solo para
quien la ocultó, y una vez.

El primer paso del recorrido de componer pasa a ser «Toca, y se escribe solo», y
señala el botón de la toma (`data-tour="componer-tocar"`).

## Lo medido

Mandos que se pueden pulsar a la vista en la primera carga de `/componer`, sin nada
guardado, contados con Chromium (`button`, `a`, `input`, deslizadores e
interruptores visibles):

| Ancho            | Antes | Después |
| ---------------- | ----- | ------- |
| Teléfono, 390 px | 41    | 20      |
| Portátil, 1280   | 24    | 26      |

En el portátil **sube**: los cuatro atajos de tonalidad y el micro se cambian por la
toma con su papel (tres), el clic, su volumen, «Tocar» y «Ocultar». Bajar eso es lo
siguiente.

Con el WAV de C, G, Am y F en bucle, sin alinear con la claqueta, la toma salió Am F
C G Am y dedujo **A menor**: empieza y acaba en Am, y eso pesa en los cierres.
Es una lectura que un músico defendería, y es para lo que está «Cambiar». **Lo que
no está medido es con una guitarra de verdad.**

## Alternativas descartadas

- **Do mayor por defecto**, como Aprender (ADR 0109). Escribe mal todo lo que se
  toque en otra tonalidad, y quien empieza no sabría por qué.
- **Preguntarla después de tocar**, con cuatro botones. Sigue pidiendo algo que
  quien empieza no sabe qué es; la aplicación ya lo sabe leer.
- **Sacarla del histograma de notas también con acordes.** Lo llena el motor de
  tono, que es de una voz: un rasgueo no le da nada que contar.
- **No fijar la deducida**, recalcularla en cada toma. La canción cambiaría de
  tonalidad sola al grabar la segunda parte.
- **Una pantalla aparte para principiantes** (`/empezar`) o un modo sencillo. Lo
  descartó quien la usa: se simplifica el banco para todos.
- **Dejar la toma en diferido y precargarla.** La primera vista seguiría pasando por
  «Abriendo tocando…» en cualquier red lenta.

## Consecuencias

- La puerta de entrada es ahora la parte que más duda. Por eso **corregir cuesta un
  toque**, en la misma toma: lo cuenta el
  [ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md).
- Quien tenía guardado entrar por Escribir sigue entrando por Escribir.
- `docs/VALIDAR.md` dejaba fuera a quien empieza de cero, y este ADR lo mete. Se
  cambia cuando lo sencillo esté entero, no con la mitad.
