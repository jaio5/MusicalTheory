# ADR 0142 — Menos chapa: el sistema del rediseño minimalista

Fecha: 2026-10-27 · Estado: aceptada · Completa a
[ADR 0070](./0070-la-sala-encendida.md) y
[ADR 0122](./0122-lo-que-se-lee-va-al-cuerpo.md)

## Contexto

Un recorrido de las dieciséis vistas a 390 y 1440 px, en los dos temas, dio la
misma enfermedad en todas: **marco y texto por encima de lo que se hace**. Lo que
lo explicaba no eran las pantallas por separado, sino unas cuantas piezas del
sistema que lo permitían:

| Lo que se vio                                                       | De dónde salía                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| En `/aprender`, a 1440: 545 palabras a 12 px frente a 139 a 16      | La regla del 0122 prohibía `text-sm` en la prosa, pero no `text-xs` |
| Profesor, repaso y planes, ~150 px de titular; el camino, 57        | Dos cabeceras para pantallas del mismo nivel                        |
| «La pregunta ───», «Dudas ───»                                      | `Section` pintaba una raya detrás de cada `h2`                      |
| La pastilla del recomendado y la tonalidad elegida, en latón macizo | Nadie vigilaba que el relleno fuera solo de la acción               |
| Tres botones principales escritos a mano, ya distintos              | `estiloBoton` existía, pero nada obligaba a usarlo                  |
| 8, 14 y redondo en la misma pantalla, pastillas de texto redondas   | Cuatro radios en los tokens y ninguna regla de cuándo cada uno      |
| El vacío del afinador, una tarjeta dentro de la columna             | Tarjetas dentro de tarjetas y listas hechas de tarjetas             |
| «La canción está en blanco» con cuarenta palabras debajo            | `ui/Vacio` no tenía tope                                            |
| «Arreglo» encima del lienzo, debajo de la pestaña «Escribir»        | `ui/Area` pinta su cabecera aunque no haya otra área                |

El rediseño va en lotes por zonas (portada, aprender, la unidad, componer, la
cuenta, el profesor y el afinador). Este ADR es el lote del sistema: lo que los
demás usan y lo que los tests vigilan.

## Decisión

**1. El texto corrido no baja de 16 px.** La regla de `coherencia.test.ts` que
prohibía `text-sm` en un `<p>`, `<li>`, `<dd>`, `<dt>` o una caja con
`max-w-prose` prohíbe ahora también `text-xs` y cualquier tamaño entre corchetes
(`text-[13px]`). Lo que es prosa sube al cuerpo o desaparece; a 16 px las frases
de 12 no caben, y eso es lo que obliga a recortar.

**2. La cabecera compacta en toda la aplicación.** `Screen` acepta
`cabecera="compacta"`, que pinta la franja de `WorkHeader` —la vuelta, el `h1` a
18 px, una línea y la acción— con lo de debajo desplazándose. El titular de 48 px
se queda para las páginas legales, que se leen como un documento. El valor por
defecto sigue siendo `titular` mientras los lotes migran, y `coherencia.test.ts`
dice qué pantalla lleva cuál.

**3. `Section` sin raya.** El título del apartado es un `h2` y nada más. La
separación la dan los dos ritmos de hueco de `Screen`.

**4. El latón relleno es la acción, y la acción es `ui/Button`.** Un enlace con
pinta de botón usa `estiloBoton`. El test busca latón macizo con la letra del
fondo encima en cualquier cadena del código —un ternario también pinta— y latón
macizo en la clase propia de un `<button>` o un `<Link>`. Se libran `ui/Button` y
el salto al contenido. Lo que está puesto lleva piloto, como ya decía
`ESTILO.md`.

**5. Un solo sistema de radios.** `rounded-md` (8 px) para todo mando y rótulo,
`rounded-lg` (14 px) para las tarjetas, `rounded-full` solo para lo que es un
círculo —un botón de icono de `size-tap`, un piloto, el avatar—. `rounded-sm` para
lo pequeño dibujado dentro de otra cosa y `rounded-xl` para la escena. El test
busca la pastilla redonda con texto (`rounded-full` con `px-`) y el mando con el
radio de una tarjeta o de una casilla. Lo que se dibuja sobre un lienzo y además
se pulsa (`absolute`) se libra.

**6. El relieve, solo donde se mira, y nunca una tarjeta dentro de otra.** Llevan
tarjeta la hoja de la partitura, los diagramas de acorde, las cuerdas del
afinador y las tarjetas de plan. Las listas y las presentaciones van sobre el
fondo. El `.hueco` dentro de una tarjeta vale; una `superficie` dentro de otra,
no. El test lo lee con el analizador de TypeScript, dentro de cada fichero, y
cuenta `ui/Panel` como tarjeta.

**7. El texto de un vacío, veinte palabras como mucho.** Lo cuenta el test de
`ui/Vacio` en todos los `<Vacio>` de `src/`.

**8. El área sola no se nombra.** `ui/Area` acepta `sola`: sin franja, el nombre
como `h2` oculto para quien navega por títulos, y sin plegar ni medida, que no
tienen con quién repartir. Si el área trae `mandos`, la fila se queda para ellos.
Decidir cuándo un área está sola es de quien monta el banco.

**Cada regla nace con su lista de lo que ya había en contra**, fichero a fichero y
con el lote que lo arregla. Las listas solo encogen: el test falla si aparece un
fichero nuevo y también si uno de la lista ya cumple, para que se borre.

## Consecuencias

- Los lotes del rediseño tienen una API y una lista cada uno: la prosa pequeña
  (32 ficheros), la cabecera titular (11 pantallas), el latón (4), los radios (6),
  la tarjeta anidada (1) y los vacíos largos (8). Cuando las listas estén vacías,
  se quitan con su segundo test, como se hizo con la del 0122.
- `ESTILO.md` deja de decir «la profundidad se usa» como si más relieve fuera
  siempre mejor: el relieve es para lo que se mira de cerca.
- La regla de las tarjetas anidadas no ve a través de componentes: una tarjeta que
  monta otro componente que pinta otra pasa. Se acepta; seguir los componentes
  pedía resolver importes y no compensaba.
- Se cierra el pendiente del ROADMAP sobre el texto a 12 px que no es rótulo: sube
  al cuerpo o se quita.
- **Revisado el 30-10-2026: la regla tenía un agujero, el `span`.** Miraba
  párrafos, listas y `max-w-prose`, y el porqué de las sugerencias de componer y el
  «Vale por…» de «A dónde ir» iban a 12 px en un `span` dentro de un botón: unas
  sesenta palabras. Suben al cuerpo, `coherencia.test.ts` mira ahora cualquier
  etiqueta pequeña con una frase escrita (un punto que cierra o seis palabras), y
  lo que sale de una variable lo miden en lo pintado las pruebas de esas dos listas.
- **Revisado el 30-10-2026: tres «Usar esta» de latón en Ideas**, uno por tarjeta,
  pasaban el test porque cada uno es un `ui/Button`. La regla dice una acción, no
  un componente: lleva el latón el de la primera idea y los demás van en contorno
  ([ADR 0158](./0158-tres-cabos-del-rediseno-pedir-a-la-vista-un-laton-y-la-rueda-en-44.md)).

## Alternativas descartadas

- **Activar la regla de `text-xs` al final, cuando cada lote haya terminado.** Deja
  semanas en las que un fichero nuevo puede meter prosa a 12 px sin que nada falle,
  y depende de que alguien se acuerde de activarla. La lista temporal vigila desde
  hoy lo nuevo y obliga a cada lote a vaciar la suya. Es lo que ya funcionó en el 0122.
- **Hacer de los 12 px un escalón con nombre para «lo auxiliar».** Es lo que pasó
  con los 14 antes del 0122: un escalón para lo menos importante acaba siendo el de
  todo lo que no es un título.
- **Cambiar ya el valor por defecto de `Screen` a la cabecera compacta.** Cambiaba
  once pantallas de golpe sin que su lote las mirara, y la línea de algunas —pensada
  para ir entera debajo del titular— se habría cortado con puntos suspensivos. El
  prop explícito deja que cada lote recorte su línea al migrar.
- **Que las pantallas de la aplicación usen `WorkHeader` directamente.** Habría que
  repetir en cada una la caja, el relleno y el `aside` de `Screen`, que es justo lo
  que `Screen` vino a quitar.
- **Un componente `BotonEnlace` en `ui/`.** `ui/` no conoce `next/link`; el estilo
  exportado (`estiloBoton`) ya era la forma de la casa y solo faltaba obligarla.
- **Prohibir todo `bg-brass` fuera de `ui/Button`.** Los pilotos, la aguja del
  afinador, las barras de avance y las notas del carril son latón macizo sin ser
  acciones ni confundirse con ellas. Se busca la firma del botón —relleno con letra
  encima, o en un control— y no el color.
- **Prohibir `rounded-full` salvo en `size-tap`.** Los pilotos, las agujas, los
  medidores y el avatar son círculos de verdad. La pastilla redonda con texto es lo
  que rompe la regla de radios, y se reconoce por su relleno de lado.
- **Vigilar las tarjetas anidadas pintando las pantallas en jsdom.** Vería a través
  de componentes, pero solo las pantallas que alguien monte con datos, y con las
  ramas que tome ese día. Leer el código las ve todas.
- **Esconder la cabecera del área contando las áreas dentro de `ui/Area`.** El área
  no sabe qué otras hay en el espacio; lo sabe el banco. Un prop que decide quien
  monta es más simple que un contexto.
